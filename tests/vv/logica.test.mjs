import fs from "node:fs"; import test from "node:test"; import assert from "node:assert/strict"; import { createHash } from "node:crypto"; import { loadApp } from "./harness.mjs";
const A=loadApp(); const globalLS=k=>A.lsGet(k);
const fresh=()=>{const P=A.useProject(A.demo()); return P;};
const T=id=>A.S.ensayos.find(x=>x.id===id), R=id=>A.S.requisitos.find(x=>x.id===id), E=id=>A.lastExec(id);

test("SHA-256 coincide con la referencia",()=>{for(const s of ["","abc","ñ≤→ ","x".repeat(5000)]) assert.equal(A.sha256(s),createHash("sha256").update(s).digest("hex"));});
test("stable ordena claves y omite undefined",()=>{assert.equal(A.stable({b:1,a:[{d:2,c:undefined}]}),'{"a":[{"d":2}],"b":1}');});
test("evaluación de criterios en ambos sentidos",()=>{
  const le={dir:"<=",obj:10,acc:12,lim:15}, ge={dir:">=",obj:10,acc:8,lim:5};
  assert.equal([9,11,14,16].map(v=>A.evalCrit(le,v)).join(),"OK,DESV,DEG,FALLO");
  assert.equal([11,9,6,4].map(v=>A.evalCrit(ge,v)).join(),"OK,DESV,DEG,FALLO");
  assert.equal(A.evalCrit(le,""),null);});
test("estados iniciales del proyecto de ejemplo",()=>{fresh(); const C=A.compute();
  const st=id=>C.test[id].st;
  assert.equal(st("U-04"),"FALLO"); assert.equal(st("I-03"),"INVAL"); assert.equal(st("U-05"),"PEND"); assert.equal(st("I-05"),"BLOQ");
  assert.equal(st("I-02"),"DEG"); assert.equal(st("SYS-04"),"DEG"); assert.equal(st("U-03"),"DESV"); assert.equal(st("VAL-01"),"NOEJEC");
  assert.equal(C.reqOwn["C-07"],"sincob");});
test("propagación del rojo por criticidad",()=>{fresh(); let C=A.compute();
  for(const id of ["C-04","SS-03","S-02","N-01"]) assert.equal(C.reqEff[id],"rojo",id);
  for(const id of ["GNC-AP","GNC","UAV"]) assert.equal(C.ssEff[id],"rojo",id);
  R("C-04").crit="Media"; C=A.compute(); assert.equal(C.reqEff["SS-03"],"ambar"); assert.equal(C.ssEff["GNC"],"ambar");});
test("validez: checklist, KO obligatorio y medidas antes de cerrar la preparación",()=>{fresh();
  const e=E("U-01"); assert.equal(A.validity(e),"OK");
  const it=e.checklist.find(i=>i.ob&&i.fase==="pre"); it.estado="ko"; assert.equal(A.validity(e),"INVAL");
  it.estado="pend"; assert.equal(A.validity(e),"PEND"); it.estado="ok";
  e.medidoEn="2000-01-01T00:00:00Z"; assert.equal(A.validity(e),"PEND");});
test("enlaces sospechosos: cambio de requisito y aceptación",()=>{fresh(); let C=A.compute(); assert.equal(C.test["SYS-02"].st,"DESV");
  R("S-02").rev=2; C=A.compute(); assert.equal(C.test["SYS-02"].st,"SOSP"); assert.match(C.test["SYS-02"].sus[0],/S-02/);
  E("SYS-02").revs=A.currentRevs(T("SYS-02")); C=A.compute(); assert.equal(C.test["SYS-02"].st,"DESV");
  R("C-04").rev=2; C=A.compute(); assert.equal(C.test["U-04"].st,"FALLO","un fallo nunca se oculta"); assert.ok(C.test["U-04"].sus.length);});
test("CSV de requisitos y ensayos: ida y vuelta y errores",()=>{fresh();
  const r=A.parseReqs(A.reqToCsv(A.S),A.S); assert.equal(r.errs.length,0); assert.equal(r.out.length,A.S.requisitos.length);
  const t=A.parseTests(A.testToCsv(A.S),A.S,r.out); assert.equal(t.errs.length,0); assert.equal(t.out.length,A.S.ensayos.length);
  assert.equal(JSON.stringify(t.out.find(x=>x.id==="I-03").criterios.map(c=>c.obj)),JSON.stringify(T("I-03").criterios.map(c=>c.obj)));
  const bad=A.parseReqs("id;nivel;texto;subsistema;criticidad;metodo;padre\nX1;Q;t;ZZ;Alta;T;NOPE",A.S); assert.ok(bad.errs.length>=3);});
test("huella del contenido: estable y sensible a cambios",()=>{fresh(); const t=T("SYS-05"), e=E("SYS-05");
  const h1=A.execHash(t,e); assert.equal(h1,A.execHash(t,e)); e.valores.c1+=1; assert.notEqual(h1,A.execHash(t,e)); e.valores.c1-=1;
  e.firmas=[{x:1}]; assert.equal(h1,A.execHash(t,e),"las firmas no forman parte del contenido"); delete e.firmas;
  t.criterios[0].obj+=1; assert.notEqual(h1,A.execHash(t,e));});
test("claves: frase de paso, firma y verificación",async()=>{
  const k=await A.createKeyPair("frase-de-prueba-1"); assert.equal(k.fp.length,64);
  await assert.rejects(A.unlockKey({enc:k.enc},"incorrecta"),/Frase de paso incorrecta/);
  const key=await A.unlockKey({enc:k.enc},"frase-de-prueba-1"); const sig=await A.signStr(key,"hola");
  assert.equal(await A.verifyStr(k.spki,sig,"hola"),true); assert.equal(await A.verifyStr(k.spki,sig,"hola!"),false);});
test("claves: un fichero de clave con iteraciones manipuladas se rechaza sin derivar",async()=>{
  const k=await A.createKeyPair("frase-de-prueba-1");
  for(const iter of [1e12,1,"310000"]){const t0=Date.now(); await assert.rejects(A.unlockKey({enc:{...k.enc,iter}},"frase-de-prueba-1"),/iteraciones/,String(iter)); assert.ok(Date.now()-t0<1000);}});
test("firma completa cierra la ejecución y un cambio la invalida",async()=>{fresh(); const t=T("SYS-05"), e=E("SYS-05");
  const roles=A.rolesNeeded(e); const people={}; const signers=[];
  for(const r of roles){const nombre="Persona "+r; people[r]=nombre; const k=await A.createKeyPair("frase-"+r+"-xxxx"); signers.push({r,nombre,k});}
  e.firmantes=people; A.S.firmantes=signers.map(s=>({id:"f"+s.k.fp.slice(0,12),nombre:s.nombre,fp:s.k.fp,spki:s.k.spki,enc:s.k.enc,creado:"2026-01-01",acreditacion:null,revocada:null}));
  assert.equal(A.firmaIssues(e).length,0); e.firmas=[];
  for(const s of signers){const key=await A.unlockKey({enc:s.k.enc},"frase-"+s.r+"-xxxx"); const f={rol:s.r,firmanteId:"f"+s.k.fp.slice(0,12),nombre:s.nombre,fp:s.k.fp,hash:A.execHash(t,e),fecha:"2026-02-01T00:00:00Z"}; f.sig=await A.signStr(key,A.firmaPayload(e,f)); e.firmas.push(f);}
  assert.equal(A.isClosed(t,e),true);
  for(const f of e.firmas) assert.equal(await A.verifyStr(A.S.firmantes.find(x=>x.id===f.firmanteId).spki,f.sig,A.firmaPayload(e,f)),true);
  e.valores.c1+=5; assert.equal(A.isClosed(t,e),false); assert.match(A.firmaState(t,e,e.firmas[0],A.execHash(t,e))[1],/Invalidada/);});
test("migraciones: datos antiguos sin esquema llegan a la versión actual y son idempotentes",()=>{
  const old=A.demo(); delete old.schema; // formato de la primera versión: sin id, roles, revisiones ni campos nuevos
  const from=A.migrateProject(old,{fresh:true}); assert.equal(from,0); assert.equal(old.schema,A.SCHEMA_VERSION);
  assert.ok(old.id&&old.roles.some(r=>r.id==="chief")&&old.firmantes&&old.params.cualificada);
  assert.ok(old.ejecuciones.every(e=>"medidoEn" in e&&e.firmantes&&e.aceptaciones));
  const snap=A.stable(old); A.migrateProject(old,{fresh:true}); assert.equal(A.stable(old),snap);
  assert.equal(JSON.stringify(A.MIGRACIONES.map(m=>m.v)),JSON.stringify(A.MIGRACIONES.map((m,i)=>i+1)),"migraciones numeradas y consecutivas");});
test("una migración de datos con contenido crea una copia de seguridad",()=>{const old=A.demo(); A.migrateProject(old);
  const copias=JSON.parse(A.__ls?.getItem?.("vv-copias")||globalLS("vv-copias")||"[]"); assert.ok(copias.length>=1); assert.match(copias[0].motivo,/esquema 0/);});
test("todas las vistas y fichas se generan sin errores (ejemplo)",()=>{fresh(); A.renderAll();
  for(const [k] of A.TABS){A.go(k);} const C=A.compute();
  for(const t of A.S.ensayos) assert.ok(A.drawerTest(t.id).length>100);
  for(const r of A.S.requisitos) assert.ok(A.drawerReq(r.id).length>100);
  for(const s of A.S.subsistemas) assert.ok(A.drawerSS(s.id).length>50);
  const t=T("SYS-04"), e=E("SYS-04"); const d=A.buildFinal(t,e); assert.ok(A.docHTML(Object.assign(d,{codigo:"X",v:1,en:"2026-01-01"})).length>1000); assert.ok(A.docMD(d).length>500);});
test("escala: 1.000 requisitos",()=>{const P=A.synthProject(1000); P.id="psint"; A.useProject(P);
  assert.equal(P.requisitos.length,1000);
  let t0=performance.now(); const C=A.compute(); const tc=performance.now()-t0;
  t0=performance.now(); P.ensayos.forEach(t=>{const e=A.lastExec(t.id); if(e) A.execHash(t,e);}); const th=performance.now()-t0;
  t0=performance.now(); for(const [k] of A.TABS) A.go(k); const tr=performance.now()-t0;
  console.log(`    ${P.requisitos.length} req · ${P.ensayos.length} ensayos · ${P.ejecuciones.length} ejecuciones | cálculo ${tc.toFixed(0)} ms · huellas ${th.toFixed(0)} ms · todas las pestañas ${tr.toFixed(0)} ms`);
  assert.ok(Object.keys(C.reqEff).length===1000);});
test("actividades: veredicto y cobertura por método",()=>{fresh(); let C=A.compute();
  assert.equal(A.tipoOf(T("AN-01")),"analisis"); assert.equal(A.esVeredicto(T("AN-01")),true);
  assert.equal(C.test["AN-01"].st,"OK"); assert.equal(C.reqCov["SS-03"],true);
  E("AN-01").veredicto="no_cumple"; A.markDirty(); C=A.compute(); assert.equal(C.test["AN-01"].st,"FALLO"); assert.equal(C.reqEff["SS-03"],"rojo");
  R("S-01").metodo="A"; C=A.compute(); assert.equal(C.reqCov["S-01"],false); assert.equal(C.reqOwn["S-01"],"sincob","sin análisis, el requisito no está cubierto");
  R("N-02").metodo="D"; C=A.compute(); assert.equal(C.reqCov["N-02"],true,"una demostración también se satisface con un ensayo");
  R("C-04").metodo="A"; C=A.compute(); assert.equal(C.reqOwn["C-04"],"rojo","un fallo se ve aunque falte la actividad del método");});
test("índice de ejecuciones se invalida al cambiar los datos",()=>{fresh(); const n=A.execsOf("U-04").length; assert.equal(n,2);
  A.S.ejecuciones.push(Object.assign(JSON.parse(JSON.stringify(E("U-04"))),{id:"EX",fecha:"2026-12-01"})); assert.equal(A.lastExec("U-04").id,"EX");
  const i=A.S.ejecuciones.findIndex(e=>e.id==="EX"); A.S.ejecuciones[i]=Object.assign({},A.S.ejecuciones[i],{id:"EY"}); A.markDirty(); assert.equal(A.lastExec("U-04").id,"EY");});
test("filtros: subsistema con descendientes, nivel, estado y texto",()=>{fresh(); A.renderAll();
  A.setF("ss","GNC"); let rs=A.S.requisitos.filter(A.reqMatch).map(r=>r.id); assert.ok(rs.includes("C-04")&&rs.includes("SS-03")&&!rs.includes("SS-01"));
  A.setF("nivel","3"); rs=A.S.requisitos.filter(A.reqMatch).map(r=>r.id); assert.equal(rs.sort().join(),"C-03,C-04");
  A.setF("estado","rojo"); rs=A.S.requisitos.filter(A.reqMatch).map(r=>r.id); assert.equal(rs.join(),"C-04");
  A.clearF(); A.setF("q","autopiloto"); assert.equal(A.S.ensayos.filter(A.testMatch).map(t=>t.id).join(),"U-04"); A.clearF();});
test("búsqueda global por código y texto",()=>{fresh(); A.renderAll(); const r=A.searchResults("c-04"); assert.equal(r[0].id,"C-04");
  assert.ok(A.searchResults("lazo").some(x=>x.id==="AN-01")); assert.ok(A.searchResults("E5").some(x=>x.kind==="exec"));});
test("matriz: las celdas suman todos los requisitos y la exportación tiene una fila por enlace",()=>{fresh(); A.renderAll();
  const {cells}=A.mxData(); assert.equal(Object.values(cells).reduce((n,a)=>n+a.length,0),A.S.requisitos.length);
  const {head,rows}=A.matrixRows(); const links=A.S.requisitos.reduce((n,r)=>n+Math.max(1,A.C.testsOfReq[r.id]?A.C.testsOfReq[r.id].length:0),0); assert.equal(rows.length,links);
  const csv=A.toCSV(head,rows); assert.ok(csv.startsWith("﻿Requisito;Texto")); assert.ok(A.viewMatriz().includes("mx"));});
test("Vista V a escala: agrupa por subsistema y no dibuja 1.000 nodos",()=>{const P=A.synthProject(1000); P.id="pV"; A.useProject(P); A.renderAll(); A.UI.vOpen={}; A.UI.vAll=false;
  let t0=performance.now(); const html=A.viewV(); const tv=performance.now()-t0;
  const nodes=(html.match(/class="vn /g)||[]).length, groups=(html.match(/class="vg /g)||[]).length;
  console.log(`    V plegada: ${groups} grupos, ${nodes} nodos, ${html.length} caracteres, ${tv.toFixed(0)} ms`);
  assert.ok(groups>10&&nodes<=60);
  A.UI.vAll=true; t0=performance.now(); const full=A.viewV(); console.log(`    V desplegada: ${(full.match(/class="vn /g)||[]).length} nodos en ${(performance.now()-t0).toFixed(0)} ms`);
  A.UI.vAll=false; A.select("req","SS-0010"); A.UI.focus=true; const foc=A.viewV(); const fn=(foc.match(/class="vn /g)||[]).length; assert.ok(fn>0&&fn<60,"modo foco: solo la cadena"); A.UI.focus=false; A.UI.sel=null;});

test("campañas: migración, demo y fuera del contenido firmado",()=>{
  const P=A.demo(); A.migrateProject(P,{fresh:true});
  assert.equal(P.schema,A.SCHEMA_VERSION); assert.ok(Array.isArray(P.campanas)&&P.campanas.length===2);
  assert.ok(P.ejecuciones.some(e=>e.campana==="CAM-01")&&P.ejecuciones.some(e=>e.campana==="CAM-02"));
  const old={proyecto:{nombre:"X"},requisitos:[],ensayos:[],ejecuciones:[],schema:5}; A.migrateProject(old); assert.equal(JSON.stringify(old.campanas),"[]");
  fresh(); const t=T("SYS-05"), e=E("SYS-05"); const h=A.execHash(t,e); e.campana="CAM-99"; assert.equal(h,A.execHash(t,e),"la campaña no forma parte del contenido firmado");
});

test("importación CSV: validación, diferencias, retirada y reincorporación",()=>{
  fresh(); const n0=A.S.requisitos.length, C0=A.compute();
  let an=A.analyzeImport("id;texto;nivel\nX;a;N"); assert.ok(an.errs.length,"faltan columnas");
  an=A.analyzeImport("id;texto;nivel;subsistema;padre\nA1;uno;N;UAV;B1\nB1;dos;S;UAV;A1"); assert.ok(an.errs.some(e=>/ciclo/.test(e)));
  an=A.analyzeImport('id;texto;nivel;subsistema\nA1;"con ; y ""comillas""";N;NOPE'); assert.ok(an.errs.some(e=>/subsistema/.test(e)));
  // CSV = todos menos el último, uno modificado, uno nuevo con actividad existente y otra por definir
  const rows=A.reqCanonRows(), drop=rows[rows.length-1][0], mod=rows[0][0];
  const act=A.S.ensayos[0].id, keep=rows.slice(0,-1).map(r=>r.slice()); keep[0][1]=keep[0][1]+" (cambiado)";
  keep.push(["NEW-1","Requisito nuevo; con punto y coma","S",rows[0][3],mod,"Alta","A",act+",AN-99","EXT-1"]);
  const csv=A.toCSV(["id","texto","nivel","subsistema","padre","criticidad","metodo","actividades","origen"],keep);
  an=A.analyzeImport(csv); assert.equal(an.errs.length,0,an.errs.join("|"));
  assert.equal(an.nuevos.length,1); assert.equal(an.modificados.length,1); assert.equal(JSON.stringify(an.ausentes),JSON.stringify([drop]));
  assert.equal(an.enlaces.length,1); assert.equal(an.porDefinir.length,1); assert.equal(an.porDefinir[0].tipo,"analisis");
  const rev0=R(mod).rev||1; const res=A.applyImport(an,{crearActs:true});
  assert.equal(res.nuevos,1); assert.equal(R(mod).rev,rev0+1); assert.equal(R(drop).estado,"revisar"); assert.equal(R("NEW-1").texto,"Requisito nuevo; con punto y coma");
  assert.ok(T(act).verifica.includes("NEW-1")); assert.ok(T("AN-99")&&T("AN-99").porDefinir);
  assert.equal(A.reqActivos().length,n0+1,"en revisión sigue contando");
  // segunda importación idéntica: nada que hacer salvo el que sigue en revisión
  an=A.analyzeImport(csv); assert.equal(an.nuevos.length+an.modificados.length+an.ausentes.length+an.enlaces.length,0); assert.equal(an.yaRevisar,1);
  // confirmar retirada: sale del ciclo y no toca la huella de sus evidencias
  const tDrop=A.S.ensayos.find(t=>t.verifica.includes(drop)), eDrop=tDrop&&A.lastExec(tDrop.id), h=eDrop&&A.execHash(tDrop,eDrop);
  A.reqConfirmarRetirada(drop,true); const C1=A.compute();
  assert.equal(R(drop).estado,"retirado"); assert.equal(C1.reqEff[drop],"retirado"); assert.equal(A.S.requisitos.length,n0+1);
  if(eDrop) assert.equal(h,A.execHash(tDrop,eDrop),"la retirada no invalida firmas");
  // si vuelve a venir en el CSV se reincorpora
  an=A.analyzeImport(A.toCSV(["id","texto","nivel","subsistema"],[...keep.map(r=>r.slice(0,4)),rows[rows.length-1].slice(0,4)]));
  assert.equal(an.reincorporados.length,1); A.applyImport(an,{}); assert.equal(R(drop).estado,undefined);
});

test("no conformidades: nivel restringe, concesión acepta y la firma de cierre levanta la restricción",async()=>{
  fresh(); A.renderAll(); let C=A.compute();
  const verde=A.S.requisitos.find(r=>C.reqEff[r.id]==="verde"&&r.padre); assert.ok(verde,"hay un requisito verde con padre");
  const n=A.ncNew({titulo:"Prueba",nivel:"bloqueante",requisitos:[verde.id],subsistemas:[]});
  C=A.compute(); assert.equal(C.reqEff[verde.id],"rojo"); assert.ok(C.reqNc[verde.id].includes(n.id));
  if(verde.crit===A.S.params.critRojo) assert.equal(C.reqEff[verde.padre],"rojo","se propaga como un fallo"); else assert.notEqual(C.reqEff[verde.padre],"verde");
  n.nivel="degradante"; C=A.compute(); assert.equal(C.reqEff[verde.id],"ambar");
  n.nivel="sin_impacto"; C=A.compute(); assert.equal(C.reqEff[verde.id],"verde"); assert.equal(C.reqNc[verde.id].length,0);
  // concesión: desde una ejecución degradada
  const tDeg=A.S.ensayos.find(t=>C.test[t.id].st==="DEG"); assert.ok(tDeg,"la demo tiene un ensayo degradado");
  A.renderAll(); const m=A.ncFromExec(tDeg.id,C.test[tDeg.id].exec.id); assert.equal(m.nivel,"degradante");
  m.causa="Holgura"; m.disposicion="concesion"; assert.ok(A.ncCloseIssues(m).some(x=>/justificación/.test(x)));
  m.justificacion="Margen aceptable para P2"; assert.equal(A.ncCloseIssues(m).length,0);
  m.nivel="bloqueante"; assert.ok(A.ncCloseIssues(m).some(x=>/bloqueante/.test(x))); m.nivel="degradante";
  const k=await A.createKeyPair("frase-chief-xxxx"); const sg={id:"fch",nombre:A.S.roles.find(r=>r.id==="chief").personas[0],fp:k.fp,spki:k.spki,enc:k.enc,creado:"2026-01-01",acreditacion:null,revocada:null};
  A.S.firmantes=[sg]; const key=await A.unlockKey({enc:k.enc},"frase-chief-xxxx");
  m.estado="cerrada"; m.cerradaEn="2026-11-15T10:00:00Z"; m.revsCierre=Object.fromEntries(m.requisitos.map(r=>[r,(C.R[r]||{}).rev||1]));
  const f={tipo:"cierre",detalle:"conc",rol:"chief",firmanteId:"fch",nombre:sg.nombre,fp:sg.fp,fecha:m.cerradaEn,hash:A.ncHash(m)}; f.sig=await A.signStr(key,A.ncPayload(m,f)); m.firmas=[f];
  assert.equal(A.ncRestringe(m),false);
  C=A.compute(); assert.equal(C.test[tDeg.id].st,"CONC"); assert.equal(C.test[tDeg.id].h,"verde");
  tDeg.verifica.forEach(r=>{ if(C.reqOwn[r]==="verde") assert.ok((C.reqConc[r]||[]).includes(m.id),"marca de concesión en "+r); });
  // cambiar el contenido invalida la firma y vuelve a restringir
  m.justificacion="otra"; assert.equal(A.ncRestringe(m),true); C=A.compute(); assert.equal(C.test[tDeg.id].st,"DEG");
  // CSV
  const csv=A.ncCsvRows(); assert.equal(csv.rows.length,2); assert.equal(csv.head[0],"id");
  // migración
  const old={proyecto:{nombre:"X"},requisitos:[],ensayos:[],ejecuciones:[],schema:6}; A.migrateProject(old); assert.equal(JSON.stringify(old.ncs),"[]");
});

test("configuración: checklists CSV, validación de configuración, impacto y rol Gestor de claves", ()=>{
  const A=loadApp(); A.useProject(A.demo());
  assert.ok(A.S.roles.some(r=>r.id==="claves"),"rol Gestor de claves en la demo");
  const old={proyecto:{nombre:"X"},requisitos:[],ensayos:[],ejecuciones:[],roles:[{id:"chief",nombre:"Chief",personas:[]}],schema:7}; A.migrateProject(old); assert.ok(old.roles.some(r=>r.id==="claves"));
  const env=Object.keys(A.S.plantillas)[0];
  let r=A.analyzeChk(`entorno;fase;id;texto;obligatorio;subpuntos;documento\n${env};pre;a;Uno;si;x | y;\n${env};post;b;Dos;no;;crit`);
  assert.equal(r.errs.length,0); assert.equal(r.envs[env][0].sub.length,2); assert.equal(r.envs[env][1].doc,"crit");
  r=A.analyzeChk(`entorno;fase;texto\n${env};zz;Uno`); assert.ok(r.errs[0].includes("desconocida"));
  r=A.analyzeChk(`entorno;fase;id;texto;obligatorio;subpuntos;documento\n${env};pre;a;Uno;si;;nope`); assert.ok(r.errs[0].includes("no existe"));
  const c=JSON.parse(JSON.stringify(A.configOf(A.S))); assert.equal(A.validateConfig(c).length,0);
  c.subsistemas=[]; assert.ok(A.validateConfig(c).some(e=>e.includes("Subsistemas en uso")));
  const before=JSON.stringify(A.S); const im=A.stateImpact(P=>{P.params.critRojo="Baja";});
  assert.equal(JSON.stringify(A.S),before,"stateImpact no modifica los datos"); assert.ok(im.total>=0);
});

/* ---- Contrato con el Redactor de requisitos (herramientas/redactor-requisitos.html) ----
   Los ficheros de tests/fixtures/redactor/ los genera el propio redactor con sus datos de ejemplo. */
const FX=f=>fs.readFileSync(new URL("./fixtures/redactor/"+f,import.meta.url),"utf8");
test("redactor: requisitos y criterios entran sin errores",()=>{fresh();
  const I=A.analyzeImport(FX("requisitos-vertice.csv")); assert.equal(I.errs.length,0,I.errs.join("\n")); A.applyImport(I,{crearActs:true});
  const revS01=R("S-01").rev||1;
  const K=A.analyzeCritImport(FX("criterios-vertice.csv")); assert.equal(K.errs.length,0,K.errs.join("\n"));
  assert.equal(K.total,16); assert.equal(K.porReq.size,7); assert.equal(K.cambian.length,7);
  const res=A.applyCritImport(K); assert.equal(res.nuevos,7); assert.equal(res.cambiados,0);
  assert.equal(R("S-01").criterios.length,4); assert.equal(R("S-01").rev||1,revS01,"la primera definición no sube la revisión");
  assert.equal(JSON.stringify(R("SS-04").criterios.map(c=>c.nombre)),JSON.stringify(["Link-loss detection time","Mass","Power"]));
  for(const r of A.S.requisitos) for(const c of r.criterios||[]){
    assert.equal(A.evalCrit(c,c.obj),"OK",r.id); assert.notEqual(A.evalCrit(c,c.lim),"FALLO",r.id);}
  assert.equal(A.analyzeCritImport(FX("criterios-vertice.csv")).cambian.length,0,"reimportar no cambia nada");});
test("criterios de requisitos: cambios suben de revisión y errores",()=>{fresh();
  A.applyImport(A.analyzeImport(FX("requisitos-vertice.csv")),{crearActs:false}); A.applyCritImport(A.analyzeCritImport(FX("criterios-vertice.csv")));
  const rev=R("S-03").rev||1, txt=FX("criterios-vertice.csv").replace("S-03;RTH initiation time;s;<=;3;","S-03;RTH initiation time;s;<=;2.5;");
  const K=A.analyzeCritImport(txt); assert.equal(K.cambian.length,1); const res=A.applyCritImport(K);
  assert.equal(res.cambiados,1); assert.equal(R("S-03").rev,rev+1); assert.match(R("S-03").hist.at(-1).cambios,/Cambian los criterios/);
  const bad=A.analyzeCritImport("requisito;criterio;unidad;sentido;objetivo;aceptable;limite\nNOPE;X;s;<=;1;2;3\nS-01;Y;s;==;1;2;3\nS-01;Z;s;<=;3;2;1\nS-01;W;s;<=;1;2;3\nS-01;w;s;<=;1;2;3");
  assert.equal(bad.errs.length,4,bad.errs.join("\n"));});
test("criterios de requisitos pasan a las actividades",()=>{fresh();
  A.applyImport(A.analyzeImport(FX("requisitos-vertice.csv")),{crearActs:false}); A.applyCritImport(A.analyzeCritImport(FX("criterios-vertice.csv")));
  const cs=A.critsFromReqs(["S-01","SS-04"],[]); assert.equal(cs.map(c=>c.nombre).join("|"),"Endurance|Volume|Mass|Power|Link-loss detection time","sin duplicar por nombre");
  assert.equal(cs.map(c=>c.id).join(),"c1,c2,c3,c4,c5");
  assert.equal(A.critsFromReqs(["S-01"],[{id:"c7",nombre:"mass"}]).length,3); assert.equal(A.critsFromReqs(["S-01"],[{id:"c7",nombre:"x"}])[0].id,"c8");
  const t=A.stubActivity({id:"AN-99",reqs:["SS-07"],tipo:"analisis"},new Date().toISOString());
  assert.equal(t.criterios.length,1); assert.equal(t.criterios[0].nombre,"Position drift");
  // Actividad por definir creada antes que los criterios: los recibe al importarlos.
  fresh(); const csv=FX("requisitos-vertice.csv").replace(/(SS-07;[^\r\n]*;A;)(;)/,"$1AN-77$2");
  const I=A.analyzeImport(csv); assert.equal(I.errs.length,0); A.applyImport(I,{crearActs:true});
  assert.equal(T("AN-77").criterios.length,0); const res=A.applyCritImport(A.analyzeCritImport(FX("criterios-vertice.csv")));
  assert.equal(res.actividades,1); assert.equal(T("AN-77").criterios[0].nombre,"Position drift");});
test("CSV: sin fórmulas al exportar y la marca se quita al importar (ida y vuelta)",()=>{
  const csv=A.toCSV(["id","nombre"],[["U-01","=HYPERLINK(\"http://x\")"],["U-02","-nota"],["U-03",-2]]);
  assert.ok(!/(^|;)"?[=+@]/m.test(csv.replace(/^﻿/,"")),csv);
  assert.deepEqual(JSON.parse(JSON.stringify(A.parseCsvText(csv).slice(1))),[["U-01","=HYPERLINK(\"http://x\")"],["U-02","-nota"],["U-03","-2"]]);});
