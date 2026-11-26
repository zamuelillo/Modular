//! Prueba técnica de concurrencia sobre la carpeta real (fase 1 del plan).
//!
//! Ejecutar a la vez en dos o más equipos, apuntando a la misma carpeta de red:
//!
//!   prueba-concurrencia ejecutar --carpeta "\\servidor\requisitos" --ciclos 300 --id EQUIPO-A
//!   prueba-concurrencia ejecutar --carpeta "\\servidor\requisitos" --ciclos 300 --id EQUIPO-B
//!
//! y después, desde cualquiera:
//!
//!   prueba-concurrencia verificar --carpeta "\\servidor\requisitos"
//!
//! Cada ciclo bloquea, lee un contador JSON, lo incrementa, publica con control de revisión y libera.
//! Cada equipo apunta en su registro las operaciones confirmadas. La verificación comprueba que ninguna
//! operación confirmada se ha perdido ni duplicado. Desconectar la red a mitad (o cerrar el proceso)
//! sirve para probar la recuperación: el bloqueo caduca y los demás siguen.
use almacen::*;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::Path;
use std::time::{Duration, Instant};

const SUB: &str = "prueba-concurrencia";
const FICH: &str = "contador.json";
const LOCK: &str = "contador.json.lock";

fn arg(args: &[String], k: &str) -> Option<String> {
    args.iter().position(|a| a == k).and_then(|i| args.get(i + 1)).cloned()
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let modo = args.get(1).map(|s| s.as_str()).unwrap_or("");
    let Some(carpeta) = arg(&args, "--carpeta") else {
        eprintln!("Uso:\n  prueba-concurrencia ejecutar --carpeta <dir> [--ciclos 300] [--id NOMBRE] [--ttl 15000] [--pausa 0]\n  prueba-concurrencia verificar --carpeta <dir>\n  prueba-concurrencia limpiar --carpeta <dir>");
        std::process::exit(2);
    };
    let dir = Path::new(&carpeta).join(SUB).to_string_lossy().into_owned();
    let code = match modo {
        "ejecutar" => ejecutar(&dir, &args),
        "verificar" => verificar(&dir),
        "limpiar" => { let _ = fs::remove_dir_all(&dir); println!("Carpeta de prueba borrada: {}", dir); 0 }
        _ => { eprintln!("Modo desconocido: usa ejecutar, verificar o limpiar"); 2 }
    };
    std::process::exit(code);
}

fn ejecutar(dir: &str, args: &[String]) -> i32 {
    let idn = identidad();
    let id = arg(args, "--id").unwrap_or_else(|| format!("{}-{}", idn.equipo, std::process::id()));
    let ciclos: u64 = arg(args, "--ciclos").and_then(|s| s.parse().ok()).unwrap_or(300);
    let ttl: u64 = arg(args, "--ttl").and_then(|s| s.parse().ok()).unwrap_or(15_000);
    let pausa: u64 = arg(args, "--pausa").and_then(|s| s.parse().ok()).unwrap_or(0);
    fs::create_dir_all(dir).expect("no se puede crear la carpeta de prueba");
    let reg = Path::new(dir).join(format!("registro-{}.jsonl", id));
    let mut log = OpenOptions::new().create(true).append(true).open(&reg).expect("no se puede abrir el registro");
    println!("[{}] {} ciclos en {} ({}, {})", id, ciclos, dir, idn.cuenta, idn.fuente);
    let (mut ok, mut fallos, mut esperas, mut rotos, mut conflictos) = (0u64, 0u64, 0u64, 0u64, 0u64);
    let mut lat: Vec<u128> = Vec::new();
    let t0 = Instant::now();
    let fichero = Path::new(dir).join(FICH).to_string_lossy().into_owned();
    for n in 0..ciclos {
        let ti = Instant::now();
        let b = match bloquear(dir, LOCK, &idn.cuenta, &id, ttl, 2000, 15 + (n % 7) * 3) {
            Ok(b) if b.obtenido => b,
            Ok(_) => { fallos += 1; eprintln!("[{}] ciclo {}: no se obtuvo el bloqueo", id, n); continue; }
            Err(e) => { fallos += 1; eprintln!("[{}] ciclo {}: {}", id, n, e); std::thread::sleep(Duration::from_millis(500)); continue; }
        };
        esperas += (b.intentos - 1) as u64;
        if b.roto.is_some() { rotos += 1; }
        let token = b.token.clone().unwrap();
        let res = (|| -> Res<u64> {
            let mut v: serde_json::Value = match leer(&fichero)? {
                Some(l) => serde_json::from_str(&l.texto).map_err(|e| e.to_string())?,
                None => serde_json::json!({"revision":0,"contador":0,"ops":[]}),
            };
            let rev = v["revision"].as_u64().unwrap_or(0);
            let op = format!("{}-{}", id, n);
            v["revision"] = (rev + 1).into();
            v["contador"] = (v["contador"].as_u64().unwrap_or(0) + 1).into();
            v["ops"].as_array_mut().unwrap().push(serde_json::json!({"op":op,"eq":id,"t":ahora_ms()}));
            v["publicadoPor"] = serde_json::json!({"cuenta":idn.cuenta,"equipo":id,"sello":nuevo_token()});
            if pausa > 0 { std::thread::sleep(Duration::from_millis(pausa)); }
            let p = publicar(dir, FICH, LOCK, &token, Some(rev), &v.to_string(), 20)?;
            writeln!(log, "{}", serde_json::json!({"op":op,"revision":p.revision,"t":ahora_ms()})).map_err(|e| e.to_string())?;
            Ok(p.revision)
        })();
        let _ = liberar(dir, LOCK, &token);
        match res {
            Ok(_) => { ok += 1; lat.push(ti.elapsed().as_millis()); }
            Err(e) => { if e.starts_with("REVISION") || e.starts_with("BLOQUEO") { conflictos += 1 } else { fallos += 1 } eprintln!("[{}] ciclo {}: {}", id, n, e); }
        }
    }
    lat.sort();
    let p = |q: f64| lat.get(((lat.len() as f64 - 1.0) * q).round() as usize).copied().unwrap_or(0);
    let resumen = serde_json::json!({"id":id,"cuenta":idn.cuenta,"fuente":idn.fuente,"ciclos":ciclos,"confirmados":ok,"conflictos":conflictos,"fallos":fallos,
        "reintentosBloqueo":esperas,"bloqueosRotos":rotos,"segundos":t0.elapsed().as_secs_f64(),"latenciaMs":{"p50":p(0.5),"p95":p(0.95),"max":p(1.0)}});
    let _ = escribir_atomico(&Path::new(dir).join(format!("resumen-{}.json", id)).to_string_lossy(), resumen.to_string().as_bytes());
    println!("[{}] confirmados {} · conflictos detectados {} · fallos {} · reintentos de bloqueo {} · bloqueos rotos {} · p50 {} ms · p95 {} ms",
        id, ok, conflictos, fallos, esperas, rotos, p(0.5), p(0.95));
    0
}

fn verificar(dir: &str) -> i32 {
    let fichero = Path::new(dir).join(FICH).to_string_lossy().into_owned();
    let Ok(Some(l)) = leer(&fichero) else { eprintln!("No existe {}", fichero); return 1; };
    let v: serde_json::Value = match serde_json::from_str(&l.texto) { Ok(v) => v, Err(e) => { eprintln!("contador.json no es JSON válido: {}", e); return 1; } };
    let ops: Vec<String> = v["ops"].as_array().map(|a| a.iter().filter_map(|o| o["op"].as_str().map(String::from)).collect()).unwrap_or_default();
    let set: std::collections::HashSet<&String> = ops.iter().collect();
    let (rev, cont) = (v["revision"].as_u64().unwrap_or(0), v["contador"].as_u64().unwrap_or(0));
    let mut problemas = Vec::new();
    if set.len() != ops.len() { problemas.push(format!("{} operaciones duplicadas en el contador", ops.len() - set.len())); }
    if cont != ops.len() as u64 { problemas.push(format!("contador {} ≠ {} operaciones", cont, ops.len())); }
    if rev != ops.len() as u64 { problemas.push(format!("revisión {} ≠ {} operaciones", rev, ops.len())); }
    let (mut confirmadas, mut perdidas) = (0u64, Vec::new());
    let mut equipos = Vec::new();
    for e in listar(dir).unwrap_or_default() {
        if e.n.starts_with("registro-") && e.n.ends_with(".jsonl") {
            let t = fs::read_to_string(Path::new(dir).join(&e.n)).unwrap_or_default();
            let mut n = 0;
            for line in t.lines().filter(|x| !x.trim().is_empty()) {
                if let Ok(j) = serde_json::from_str::<serde_json::Value>(line) {
                    let op = j["op"].as_str().unwrap_or("").to_string();
                    n += 1; confirmadas += 1;
                    if !set.contains(&op) { perdidas.push(op); }
                }
            }
            equipos.push(format!("{} ({} confirmadas)", e.n.trim_start_matches("registro-").trim_end_matches(".jsonl"), n));
        }
    }
    if !perdidas.is_empty() { problemas.push(format!("{} operaciones confirmadas que NO están en el contador (escrituras perdidas): {:?}", perdidas.len(), &perdidas[..perdidas.len().min(10)])); }
    let sin_registro = ops.len() as i64 - confirmadas as i64;
    println!("Equipos: {}", equipos.join(", "));
    println!("Contador {} · revisión {} · operaciones {} · confirmadas en registros {}", cont, rev, ops.len(), confirmadas);
    if sin_registro > 0 { println!("Aviso: {} operaciones publicadas sin confirmar en el registro (proceso interrumpido justo después de publicar): no es una pérdida.", sin_registro); }
    if problemas.is_empty() { println!("RESULTADO: CORRECTO · ninguna escritura perdida ni duplicada"); 0 }
    else { for p in &problemas { println!("PROBLEMA: {}", p); } println!("RESULTADO: FALLA · la carpeta no garantiza la exclusión entre equipos"); 1 }
}
