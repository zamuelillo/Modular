#!/usr/bin/env node
// Compila los instaladores de Vértice usando GitHub Actions para Windows y Codemagic para macOS
// y, si GitHub no tiene minutos (sus jobs no llegan a arrancar), lo pasa todo a Codemagic.
//
//   node herramientas/compilar-escritorio.mjs              GitHub (Windows) + Codemagic (macOS); respaldo automático
//   node herramientas/compilar-escritorio.mjs --codemagic  directamente todo en Codemagic
//   Opciones: --ref <rama>  (por defecto main)   --repo <dueño/repo>   --no-esperar
//
// Requisitos: gh con sesión iniciada (gh auth login) y, para el respaldo, la variable de entorno
// CODEMAGIC_API_TOKEN (Codemagic › Teams › Personal Account › Integrations › Codemagic API).
// CODEMAGIC_APP_ID es opcional: si falta, se busca la app de Codemagic enlazada a este repositorio.
//
// En Codemagic solo son gratis las máquinas macOS: el respaldo de Windows se compila allí de forma cruzada
// (workflow tauri-windows-cross de codemagic.yaml) y produce solo el instalador -setup.exe, sin .msi.

import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const opcion = (nombre) => args.includes(nombre);
const valor = (nombre, defecto) => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : defecto;
};

const REF = valor("--ref", "main");
const ESPERAR = !opcion("--no-esperar");
const WORKFLOW_GH = "escritorio.yml";
const CM_MACOS = "tauri-macos-build";
const CM_WINDOWS = "tauri-windows-cross";
const API = "https://api.codemagic.io";

const dormir = (s) => new Promise((r) => setTimeout(r, s * 1000));
const gh = (...a) => execFileSync("gh", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

function repositorio() {
  const r = valor("--repo", null);
  if (r) return r;
  try {
    return gh("repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner");
  } catch {
    return "zamuelillo/Modular";
  }
}
const REPO = repositorio();

// ---------- GitHub ----------

// Devuelve "github" si GitHub está compilando, "sin-minutos" si sus jobs no arrancan.
async function lanzarEnGitHub() {
  const inicio = Date.now();
  console.log(`GitHub: lanzando ${WORKFLOW_GH} en ${REPO} (${REF})…`);
  gh("workflow", "run", WORKFLOW_GH, "-R", REPO, "--ref", REF, "-f", "macos=true");

  let id = null;
  for (let i = 0; i < 12 && !id; i++) {
    await dormir(5);
    const runs = JSON.parse(gh("run", "list", "-R", REPO, "--workflow", WORKFLOW_GH, "--event", "workflow_dispatch",
      "--limit", "5", "--json", "databaseId,createdAt"));
    const r = runs.find((x) => Date.parse(x.createdAt) >= inicio - 15000);
    if (r) id = r.databaseId;
  }
  if (!id) throw new Error("No aparece la ejecución en GitHub Actions.");
  const url = `https://github.com/${REPO}/actions/runs/${id}`;
  console.log(`GitHub: ejecución ${url}`);

  // Un job sin pasos y fallido = GitHub no le dio máquina (sin minutos o límite de gasto).
  for (let i = 0; i < 30; i++) {
    await dormir(10);
    const run = JSON.parse(gh("run", "view", String(id), "-R", REPO, "--json", "status,conclusion,jobs"));
    const jobs = run.jobs || [];
    const arrancado = jobs.some((j) => (j.steps || []).length > 0);
    const sinMaquina = jobs.length > 0 && jobs.every((j) => j.status === "completed" && j.conclusion === "failure" && (j.steps || []).length === 0);
    if (arrancado) {
      console.log("GitHub: compilando. Windows en GitHub y macOS en Codemagic (lo lanza el propio workflow).");
      return "github";
    }
    if (sinMaquina) {
      console.log("GitHub: los jobs no han arrancado (¿sin minutos o límite de gasto?). Paso todo a Codemagic.");
      return "sin-minutos";
    }
  }
  console.log(`GitHub: la ejecución sigue en cola tras 5 minutos; la dejo seguir. Revisa ${url}`);
  return "github";
}

// ---------- Codemagic ----------

async function cm(ruta, cuerpo) {
  const token = process.env.CODEMAGIC_API_TOKEN;
  if (!token) throw new Error("Falta la variable de entorno CODEMAGIC_API_TOKEN para usar Codemagic.");
  const r = await fetch(API + ruta, {
    method: cuerpo ? "POST" : "GET",
    headers: { "x-auth-token": token, "Content-Type": "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`Codemagic ${ruta}: HTTP ${r.status} ${texto}`);
  return texto ? JSON.parse(texto) : {};
}

async function idAppCodemagic() {
  if (process.env.CODEMAGIC_APP_ID) return process.env.CODEMAGIC_APP_ID;
  const { applications = [] } = await cm("/apps");
  const repo = REPO.toLowerCase();
  const app = applications.find((a) => JSON.stringify(a).toLowerCase().includes(repo)) ||
    (applications.length === 1 ? applications[0] : null);
  if (!app) throw new Error(`No encuentro la app de Codemagic de ${REPO}; define CODEMAGIC_APP_ID.`);
  return app._id;
}

async function lanzarEnCodemagic(appId, workflowId) {
  const { buildId } = await cm("/builds", { appId, workflowId, branch: REF });
  const url = `https://codemagic.io/app/${appId}/build/${buildId}`;
  console.log(`Codemagic: ${workflowId} → ${url}`);
  return { workflowId, buildId, url };
}

async function esperarCodemagic(builds) {
  const finales = new Set(["finished", "failed", "canceled", "timeout", "skipped"]);
  const estado = {};
  while (builds.some((b) => !finales.has(estado[b.buildId]))) {
    await dormir(30);
    for (const b of builds) {
      if (finales.has(estado[b.buildId])) continue;
      const { build } = await cm(`/builds/${b.buildId}`);
      if (build.status !== estado[b.buildId]) console.log(`Codemagic: ${b.workflowId} → ${build.status}`);
      estado[b.buildId] = build.status;
    }
  }
  const fallidos = builds.filter((b) => estado[b.buildId] !== "finished");
  for (const b of builds) console.log(`${estado[b.buildId] === "finished" ? "✅" : "❌"} ${b.workflowId}: ${b.url}`);
  return fallidos.length === 0;
}

// ---------- Principal ----------

try {
  const destino = opcion("--codemagic") ? "sin-minutos" : await lanzarEnGitHub();
  if (destino === "sin-minutos") {
    const appId = await idAppCodemagic();
    const builds = [await lanzarEnCodemagic(appId, CM_MACOS), await lanzarEnCodemagic(appId, CM_WINDOWS)];
    if (ESPERAR) process.exitCode = (await esperarCodemagic(builds)) ? 0 : 1;
  }
} catch (e) {
  console.error(`Error: ${e.message}`);
  process.exitCode = 1;
}
