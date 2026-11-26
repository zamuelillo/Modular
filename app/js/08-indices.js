"use strict";
/* ---------- Índices, recálculo bajo demanda, filtros y búsqueda ---------- */
let DATA_STAMP=1, DIRTY=true;
function markDirty(){DATA_STAMP++; DIRTY=true;}
const EXIDX={arr:null,len:-1,stamp:0,map:new Map()};
/* Ejecuciones de cada actividad, ordenadas por fecha. Se reconstruye solo cuando cambian los datos. */
function exIndex(){
  if(EXIDX.arr!==S.ejecuciones||EXIDX.len!==S.ejecuciones.length||EXIDX.stamp!==DATA_STAMP){
    const m=new Map(); S.ejecuciones.forEach((e,i)=>{let a=m.get(e.ensayo); if(!a){a=[]; m.set(e.ensayo,a);} a.push({e,i});});
    m.forEach((a,k)=>m.set(k,a.sort((x,y)=>x.e.fecha<y.e.fecha?-1:x.e.fecha>y.e.fecha?1:x.i-y.i).map(x=>x.e)));
    EXIDX.arr=S.ejecuciones; EXIDX.len=S.ejecuciones.length; EXIDX.stamp=DATA_STAMP; EXIDX.map=m;
  }
  return EXIDX.map;
}
/* Subsistema de primer nivel (hijo directo de la raíz) al que pertenece un elemento. */
function topOf(ssId){let s=C.SS[ssId]; if(!s) return (S.subsistemas.find(x=>!x.padre)||{}).id; if(!s.padre) return s.id; while(s.padre&&C.SS[s.padre]&&C.SS[s.padre].padre) s=C.SS[s.padre]; return s.id;}
function ssWithDesc(id){const out=new Set([id]); const walk=x=>(C.kidsSS[x]||[]).forEach(k=>{out.add(k); walk(k);}); walk(id); return out;}
const lvlIndexTest=c=>(S.niveles||DEF_NIVELES).findIndex(n=>n.test===c);
function primarySS(t){return t.subsistemas[0]||((C.R[t.verifica[0]]||{}).ss)||(S.subsistemas.find(x=>!x.padre)||{}).id;}

/* Filtros persistentes por proyecto (en este navegador). */
const defF=()=>({q:"",ss:"",nivel:"",estado:"",crit:"",entorno:"",tipo:"",mov:"",moc:""});
function loadFilters(){try{UI.f=Object.assign(defF(),JSON.parse(localStorage.getItem("vv-filtros-"+S.id)||"{}"));}catch(e){UI.f=defF();} UI.fPid=S.id;}
function setF(k,v){UI.f[k]=v; try{localStorage.setItem("vv-filtros-"+S.id,JSON.stringify(UI.f));}catch(e){} UI.listLimit={}; renderAll();}
function clearF(){UI.f=defF(); try{localStorage.removeItem("vv-filtros-"+S.id);}catch(e){} UI.listLimit={}; renderAll();}
const fActive=()=>Object.values(UI.f||{}).some(v=>v!=="");
let FC={ss:null,q:""};
function prepFilters(){if(!UI.f||UI.fPid!==S.id) loadFilters(); FC={ss:UI.f.ss&&C.SS[UI.f.ss]?ssWithDesc(UI.f.ss):null,q:UI.f.q.trim().toLowerCase()};}
function reqMatch(r){const f=UI.f;
  if(r.estado==="retirado"&&f.estado!=="retirado") return false;
  if(FC.ss&&!FC.ss.has(r.ss)) return false;
  if(f.nivel!==""&&lvlIndexReq(r.nivel)!==+f.nivel) return false;
  if(f.estado&&C.reqEff[r.id]!==f.estado) return false;
  if(f.crit&&r.crit!==f.crit) return false;
  if(f.mov&&!((r.planes&&r.planes.length)?r.planes.some(p=>p.metodo===f.mov):r.metodo===f.mov)) return false;
  if(f.moc!==""&&f.moc!==undefined&&!(r.planes||[]).some(p=>String(p.moc)===String(f.moc))) return false;
  if(f.entorno&&!(C.testsOfReq[r.id]||[]).some(t=>C.TT[t].entorno===f.entorno)) return false;
  if(f.tipo&&!(C.testsOfReq[r.id]||[]).some(t=>tipoOf(C.TT[t])===f.tipo)) return false;
  if(FC.q&&!(r.id+" "+r.texto).toLowerCase().includes(FC.q)) return false;
  return true;}
function testMatch(t){const f=UI.f;
  if(FC.ss&&!(t.subsistemas.some(s=>FC.ss.has(s))||t.verifica.some(r=>C.R[r]&&FC.ss.has(C.R[r].ss)))) return false;
  if(f.nivel!==""&&lvlIndexTest(t.nivel)!==+f.nivel) return false;
  if(f.estado&&C.test[t.id].h!==f.estado) return false;
  if(f.crit&&!t.verifica.some(r=>C.R[r]&&C.R[r].crit===f.crit)) return false;
  if(f.entorno&&t.entorno!==f.entorno) return false;
  if(f.tipo&&tipoOf(t)!==f.tipo) return false;
  if(FC.q&&!(t.id+" "+t.nombre).toLowerCase().includes(FC.q)) return false;
  return true;}
function filterBar(count){
  const f=UI.f, lv=S.niveles||DEF_NIVELES, o=(v,l,cur)=>`<option value="${esc(v)}" ${String(cur)===String(v)?"selected":""}>${esc(l)}</option>`;
  const depth=id=>{let d=0,s=C.SS[id]; while(s&&s.padre){d++; s=C.SS[s.padre];} return d;};
  const conPlanes=S.requisitos.some(r=>(r.planes||[]).length), mocs=[...new Set(S.requisitos.flatMap(r=>(r.planes||[]).map(p=>p.moc)).filter(x=>x!=null&&x!==""))].sort((a,b)=>a-b);
  const na=["ss","nivel","estado","crit","entorno","tipo","mov","moc"].filter(k=>f[k]!==""&&f[k]!==undefined&&f[k]!==null).length;
  return `<div class="fbar ${UI.fOpen?"fopen":""}" role="search">
    <input class="inp" id="f-q" type="search" placeholder="Filtrar por texto o código" value="${esc(f.q)}" onchange="setF('q',this.value)" aria-label="Filtrar por texto"><button class="btn sm ftog" onclick="UI.fOpen=!UI.fOpen;renderAll()" aria-expanded="${!!UI.fOpen}">Filtros${na?` (${na})`:""}</button>
    <select class="inp" id="f-ss" aria-label="Subsistema" onchange="setF('ss',this.value)">${o("","Todos los subsistemas",f.ss)}${S.subsistemas.map(x=>o(x.id,"  ".repeat(depth(x.id))+x.id+" · "+x.nombre,f.ss)).join("")}</select>
    <select class="inp" id="f-niv" aria-label="Nivel de la V" onchange="setF('nivel',this.value)">${o("","Todos los niveles",f.nivel)}${lv.map((n,i)=>o(i,n.reqNombre+" ↔ "+n.testNombre,f.nivel)).join("")}</select>
    <select class="inp" id="f-est" aria-label="Estado" onchange="setF('estado',this.value)">${o("","Todos los estados",f.estado)}${Object.keys(HEALTH).map(h=>o(h,HEALTH[h].lbl,f.estado)).join("")}</select>
    <select class="inp" id="f-cr" aria-label="Criticidad" onchange="setF('crit',this.value)">${o("","Todas las criticidades",f.crit)}${(S.params||DEF_PARAMS).criticidades.map(c=>o(c,c,f.crit)).join("")}</select>
    <select class="inp" id="f-env" aria-label="Entorno" onchange="setF('entorno',this.value)">${o("","Todos los entornos",f.entorno)}${Object.keys(S.plantillas||{}).map(k=>o(k,k,f.entorno)).join("")}</select>
    <select class="inp" id="f-tipo" aria-label="Tipo de actividad" onchange="setF('tipo',this.value)">${o("","Todos los tipos",f.tipo)}${Object.entries(TIPO_ACT).map(([k,v])=>o(k,v,f.tipo)).join("")}</select>
    <select class="inp" id="f-mov" aria-label="Método de verificación (MoV)" onchange="setF('mov',this.value)">${o("","Todos los MoV",f.mov)}${Object.entries(METODO).map(([k,v])=>o(k,k+" · "+v,f.mov)).join("")}</select>
    ${conPlanes?`<select class="inp" id="f-moc" aria-label="Medio de cumplimiento (MOC)" onchange="setF('moc',this.value)">${o("","Todos los MOC",f.moc)}${mocs.map(m=>o(m,"MOC "+m+(MOC_NOMBRE[m]?" · "+MOC_NOMBRE[m]:""),f.moc)).join("")}</select>`:""}
    ${fActive()?`<button class="btn sm" onclick="clearF()">Quitar filtros</button>`:""}${count?`<span class="muted fcount">${count}</span>`:""}
  </div>`;
}
/* Listas largas: se dibujan por tramos y se amplían al llegar al final. */
function listChunk(key,items,renderItem,step=150){
  const lim=(UI.listLimit&&UI.listLimit[key])||step, shown=items.slice(0,lim);
  return shown.map(renderItem).join("")+(items.length>lim?`<div class="p more" data-more="${key}"><button class="btn sm" onclick="moreRows('${key}',${step})">Mostrar ${Math.min(step,items.length-lim)} más (quedan ${items.length-lim})</button></div>`:"");
}
function moreRows(key,step){UI.listLimit=UI.listLimit||{}; UI.listLimit[key]=((UI.listLimit[key])||step)+step; const y=window.scrollY; renderMain(); window.scrollTo(0,y);}
function observeMore(){
  if(typeof IntersectionObserver==="undefined") return;
  document.querySelectorAll("[data-more]").forEach(el=>{const io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){io.disconnect(); moreRows(el.dataset.more,150);}},{rootMargin:"300px"}); io.observe(el);});
}

/* Búsqueda global (Ctrl+K o /). */
function openSearch(){UI.search={q:"",i:0}; renderSearch(); setTimeout(()=>{const el=document.getElementById("gs-q"); if(el) el.focus();},0);}
function closeSearch(){UI.search=null; const r=document.getElementById("searchRoot"); if(r) r.innerHTML="";}
function searchResults(q){
  q=q.trim().toLowerCase(); if(!q) return [];
  const out=[], push=(score,kind,id,title,sub,h,extra)=>out.push({score,kind,id,title,sub,h,extra});
  const sc=(id,txt)=>{const i=id.toLowerCase(); if(i===q) return 0; if(i.startsWith(q)) return 1; if(i.includes(q)) return 2; if(txt.toLowerCase().includes(q)) return 3; return -1;};
  S.requisitos.forEach(r=>{const s=sc(r.id,r.texto); if(s>=0) push(s,"req",r.id,r.texto,"Requisito · "+(LVL_REQ[r.nivel]||r.nivel),C.reqEff[r.id]);});
  S.ensayos.forEach(t=>{const s=sc(t.id,t.nombre); if(s>=0) push(s,"test",t.id,t.nombre,TIPO_ACT[tipoOf(t)]+" · "+t.entorno,C.test[t.id].h);});
  S.subsistemas.forEach(x=>{const s=sc(x.id,x.nombre); if(s>=0) push(s,"ss",x.id,x.nombre,"Subsistema",C.ssEff[x.id]);});
  (S.ncs||[]).forEach(n=>{const s=sc(n.id,n.titulo||""); if(s>=0) push(s,"nc",n.id,n.titulo||"(sin título)",`No conformidad · ${NC_NIVEL[n.nivel].lbl} · ${NC_EST[n.estado]}`,ncRestringe(n)?NC_NIVEL[n.nivel].h:"verde");});
  (S.campanas||[]).forEach(c=>{const s=sc(c.id,c.nombre); if(s>=0) push(s+0.2,"camp",c.id,c.nombre,"Campaña",null);});
  S.ejecuciones.forEach(e=>{const s=sc(e.id,[e.ensayo,e.sw,e.hw,e.aeronave].join(" ")); if(s>=0) push(s+0.5,"exec",e.id,`${e.ensayo} · ${fdate(e.fecha)}`,`Ejecución · ${e.sw||""} ${e.aeronave||""}`,null,e.ensayo);});
  return out.sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id)).slice(0,40);
}
function renderSearch(){
  const root=document.getElementById("searchRoot"); if(!root||!UI.search) return;
  if(!document.getElementById("gs-q")) root.innerHTML=`<div class="docscrim" onclick="closeSearch()"></div><div class="gsearch" role="dialog" aria-label="Buscar"><input class="inp" id="gs-q" placeholder="Busca requisitos, actividades, subsistemas, no conformidades, campañas o ejecuciones" autocomplete="off" oninput="UI.search.q=this.value;UI.search.i=0;renderSearchList()" onkeydown="searchKey(event)"><div id="gs-list" class="gslist"></div><p class="muted" style="margin:0;padding:6px 12px;font-size:12px">↑ ↓ para moverte · Intro para abrir · Esc para cerrar</p></div>`;
  renderSearchList();
}
function renderSearchList(){
  const el=document.getElementById("gs-list"); if(!el) return; const res=searchResults(UI.search.q); UI.search.res=res;
  el.innerHTML=res.length?res.map((x,i)=>`<div class="gsrow ${i===UI.search.i?"on":""}" onclick="pickSearch(${i})" onmouseenter="UI.search.i=${i}"><span class="mono" style="font-weight:600">${esc(x.id)}</span><span class="gstxt">${esc(x.title)}<br><span class="muted" style="font-size:12px">${esc(x.sub)}</span></span>${x.h?`<span class="chip h-${x.h}">${esc(HEALTH[x.h].lbl)}</span>`:""}</div>`).join(""):(UI.search.q.trim()?'<div class="p muted">Sin resultados.</div>':'');
}
function searchKey(ev){const s=UI.search; if(!s) return; const n=(s.res||[]).length;
  if(ev.key==="ArrowDown"){ev.preventDefault(); s.i=Math.min(n-1,s.i+1); renderSearchList();}
  else if(ev.key==="ArrowUp"){ev.preventDefault(); s.i=Math.max(0,s.i-1); renderSearchList();}
  else if(ev.key==="Enter"){ev.preventDefault(); pickSearch(s.i);} else if(ev.key==="Escape"){closeSearch();}}
function pickSearch(i){const x=(UI.search.res||[])[i]; if(!x) return; closeSearch(); if(x.kind==="exec"){UI.execSel[x.extra]=x.id; select("test",x.extra);} else if(x.kind==="camp"){UI.campOpen[x.id]=true; go("proyecto");} else select(x.kind,x.id);}
document.addEventListener("keydown",ev=>{if((ev.key==="k"&&(ev.ctrlKey||ev.metaKey))||(ev.key==="/"&&!isEditing()&&!UI.search)){ev.preventDefault(); openSearch();}});
