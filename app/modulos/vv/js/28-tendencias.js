import { exponer } from './global.js';
import * as __este from './28-tendencias.js';
import {
  TEST_ST, esVeredicto, // 00-config.js
  S, UI, set_S, // 02-estado.js
  esc, fdate, fmt, pl, sym, // 03-utilidades.js
  compute, execEval, execsOf, // 04-motor.js
  DATA_STAMP, // 08-indices.js
  renderAll, // 10-render.js
  reqActivos, // 26-importacion.js
  ncRestringe, // 27-nc.js
} from './vv.js';
exponer(__este);
/* ---------- Fase D3: tendencias (histórico calculado, sin instantáneas) ----------
   El estado en una fecha se recalcula con el mismo motor, usando solo las ejecuciones hasta esa fecha
   y las no conformidades tal como estaban entonces. Los requisitos son los actuales (vigentes y en revisión). */
UI.tr=UI.tr||{camp:"",sn:"",act:"",crit:""};
export const TR_MAX=40;
export function trExecs(){const f=UI.tr; return (S.ejecuciones||[]).filter(e=>(!f.camp||(f.camp==="__ninguna"?!e.campana:e.campana===f.camp))&&(!f.sn||e.aeronave===f.sn));}
export function trDates(E){const s=new Set(E.map(e=>e.fecha).filter(Boolean)); (S.ncs||[]).forEach(n=>{if(n.creada) s.add(String(n.creada).slice(0,10)); if(n.cerradaEn) s.add(String(n.cerradaEn).slice(0,10));});
  let d=[...s].sort(); if(d.length>TR_MAX){const step=(d.length-1)/(TR_MAX-1); d=Array.from({length:TR_MAX},(_,i)=>d[Math.round(i*step)]);} return d;}
export function ncAsOf(n,d){if(String(n.creada).slice(0,10)>d) return null; const closed=n.cerradaEn&&String(n.cerradaEn).slice(0,10)<=d;
  if(closed) return n; return Object.assign({},n,{estado:n.estado==="cerrada"||n.estado==="anulada"?"analisis":n.estado});}
export let TR_MEMO={key:null,val:null};
export function trHistory(){
  const E=trExecs(), dates=trDates(E), key=[S.id,DATA_STAMP,UI.tr.camp,UI.tr.sn].join("|");
  if(TR_MEMO.key===key) return TR_MEMO.val;
  const saved=S, rq=reqActivos(), pts=[];
  try{ for(const d of dates){
      const ex=E.filter(e=>e.fecha<=d), ncs=(saved.ncs||[]).map(n=>ncAsOf(n,d)).filter(Boolean);
      set_S(Object.assign({},saved,{ejecuciones:ex,ncs})); const c=compute();
      const o={d,verde:0,conc:0,ambar:0,rojo:0,pend:0};
      rq.forEach(r=>{const h=c.reqEff[r.id]; if(h==="verde"){o.verde++; if((c.reqConc[r.id]||[]).length) o.conc++;} else if(h==="ambar") o.ambar++; else if(h==="rojo") o.rojo++; else o.pend++;});
      const nc={bloqueante:0,degradante:0,sin_impacto:0,cerradas:0};
      ncs.forEach(n=>{ if(ncRestringe(n)) nc[n.nivel]++; else nc.cerradas++; }); o.nc=nc; pts.push(o);} }
  finally{set_S(saved);}
  TR_MEMO={key,val:{pts,total:rq.length}}; return TR_MEMO.val;}

/* ---- SVG ---- */
export const TRW=720, TRH=250, TRM={l:44,r:16,t:14,b:44};
export function trAxisX(dates){const n=dates.length, w=TRW-TRM.l-TRM.r, every=Math.max(1,Math.ceil(n/8));
  return dates.map((d,i)=>i%every&&i!==n-1?"":`<text x="${TRM.l+(i+0.5)*w/n}" y="${TRH-TRM.b+16}" text-anchor="middle" class="tax">${esc(fdate(d))}</text>`).join("");}
export function trAxisY(max,step){const h=TRH-TRM.t-TRM.b, out=[]; for(let v=0;v<=max+1e-9;v+=step){const y=TRM.t+h-(v/max)*h; out.push(`<line x1="${TRM.l}" x2="${TRW-TRM.r}" y1="${y}" y2="${y}" class="tgrid"/><text x="${TRM.l-6}" y="${y+4}" text-anchor="end" class="tax">${fmtN(v)}</text>`);} return out.join("");}
export function niceStep(x){if(!(x>0)) return 1; const p=Math.pow(10,Math.floor(Math.log10(x))), f=x/p; return (f<=1?1:f<=2?2:f<=5?5:10)*p;}
export const fmtN=v=>Math.abs(v)>=100||Number.isInteger(v)?String(Math.round(v*100)/100):String(+v.toFixed(2));
export function trStackBars(pts,keys,label){
  const n=pts.length, w=TRW-TRM.l-TRM.r, h=TRH-TRM.t-TRM.b, max=Math.max(1,...pts.map(p=>keys.reduce((s,k)=>s+k.v(p),0)));
  const st=Math.max(1,niceStep(max/5)), ymax=st*Math.ceil(max/st), bw=Math.max(4,Math.min(28,w/n*0.6));
  const bars=pts.map((p,i)=>{const cx=TRM.l+(i+0.5)*w/n; let y=TRM.t+h; const segs=keys.map(k=>{const v=k.v(p); if(!v) return ""; const hh=v/ymax*h; y-=hh; return `<rect x="${cx-bw/2}" y="${y+1}" width="${bw}" height="${Math.max(0,hh-2)}" rx="2" fill="${k.c}"/>`;}).join("");
    return `<g class="tbar">${segs}<rect x="${cx-bw/2-4}" y="${TRM.t}" width="${bw+8}" height="${h}" fill="transparent"><title>${esc(fdate(p.d))}\n${keys.map(k=>`${k.l}: ${k.v(p)}`).join("\n")}</title></rect></g>`;}).join("");
  return `<svg viewBox="0 0 ${TRW} ${TRH}" class="tchart" role="img" aria-label="${esc(label)}">${trAxisY(ymax,st)}${bars}${trAxisX(pts.map(p=>p.d))}</svg>`;}
export function trLegend(keys){return `<div class="legend" style="margin:4px 0 0">${keys.map(k=>`<span class="tleg"><i style="background:${k.c}"></i>${esc(k.l)}</span>`).join("")}</div>`;}
export function trTable(cols,rows){return `<details style="margin-top:6px"><summary class="muted" style="cursor:pointer;font-size:12.5px">Ver como tabla</summary><div style="overflow:auto;max-height:260px"><table class="ttab"><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div></details>`;}

/* ---- Por criterio ---- */
export function trCritChart(t,c){
  const E=execsOf(t.id).filter(e=>trExecs().includes(e)&&typeof (e.valores||{})[c.id]==="number"&&!e.bloqueado);
  if(!E.length) return '<p class="muted" style="margin:0;font-size:13px">Este criterio no tiene medidas con los filtros elegidos.</p>';
  const vals=E.map(e=>e.valores[c.id]), refs=[["Objetivo",c.obj],["Aceptable",c.acc],["Límite",c.lim]].filter(r=>typeof r[1]==="number");
  let lo=Math.min(...vals,...refs.map(r=>r[1])), hi=Math.max(...vals,...refs.map(r=>r[1])); const pad=(hi-lo||Math.abs(hi)||1)*0.12; lo-=pad; hi+=pad;
  const n=E.length, w=TRW-TRM.l-TRM.r, h=TRH-TRM.t-TRM.b, X=i=>TRM.l+(i+0.5)*w/n, Y=v=>TRM.t+h-(v-lo)/(hi-lo)*h;
  const step=niceStep((hi-lo)/4), grid=[]; for(let v=Math.ceil(lo/step)*step;v<=hi;v+=step) grid.push(`<line x1="${TRM.l}" x2="${TRW-TRM.r}" y1="${Y(v)}" y2="${Y(v)}" class="tgrid"/><text x="${TRM.l-6}" y="${Y(v)+4}" text-anchor="end" class="tax">${fmtN(v)}</text>`);
  const RC={Objetivo:"var(--ok)",Aceptable:"var(--warn)",Límite:"var(--fail)"};
  const merged=[]; refs.forEach(([l,v])=>{const m=merged.find(x=>Math.abs(Y(x[1])-Y(v))<12); if(m) m[0]+=" y "+l.toLowerCase(); else merged.push([l,v]);});
  const rl=merged.map(([l,v])=>`<line x1="${TRM.l}" x2="${TRW-TRM.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="${RC[l.split(" ")[0]]}" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${TRW-TRM.r-2}" y="${Y(v)-4}" text-anchor="end" class="tax" style="fill:var(--muted)">${l} ${sym(c)} ${fmtN(v)}</text>`).join("");
  const path=E.map((e,i)=>`${i?"L":"M"}${X(i).toFixed(1)},${Y(e.valores[c.id]).toFixed(1)}`).join("");
  const HC={verde:"var(--ok)",ambar:"var(--warn)",rojo:"var(--fail)",azul:"var(--pend)",gris:"var(--none)"};
  const dots=E.map((e,i)=>{const lv=execEval(t,e).per[c.id], col=HC[(TEST_ST[lv]||{}).h]||"var(--none)";
    return `<g><circle cx="${X(i)}" cy="${Y(e.valores[c.id])}" r="5" fill="${col}" stroke="var(--surface)" stroke-width="2"/><circle cx="${X(i)}" cy="${Y(e.valores[c.id])}" r="12" fill="transparent" style="cursor:pointer" data-accion="openExec('${esc(t.id)}','${esc(e.id)}')"><title>${esc(e.id)} · ${esc(fdate(e.fecha))}${e.aeronave?" · "+esc(e.aeronave):""}\n${fmt(e.valores[c.id])} ${esc(c.unidad)} → ${lv?TEST_ST[lv].lbl:"—"}</title></circle></g>`;}).join("");
  const xl=E.map((e,i)=>{const every=Math.max(1,Math.ceil(n/8)); return i%every&&i!==n-1?"":`<text x="${X(i)}" y="${TRH-TRM.b+16}" text-anchor="middle" class="tax">${esc(fdate(e.fecha))}</text>`;}).join("");
  return `<svg viewBox="0 0 ${TRW} ${TRH}" class="tchart" role="img" aria-label="Evolución de ${esc(c.nombre)}">${grid.join("")}${rl}<path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2"/>${dots}${xl}</svg>
    <div class="legend" style="margin:4px 0 0">${["OK","DEG","FALLO"].map(k=>`<span class="tleg"><i style="background:${HC[TEST_ST[k].h]}"></i>${TEST_ST[k].lbl}</span>`).join("")}<span class="tleg"><i style="background:var(--accent);height:2px;border-radius:0"></i>${esc(c.nombre)} (${esc(c.unidad)})</span></div>
    ${trTable(["Ejecución","Fecha","Aeronave","Campaña","Medido","Resultado"],E.map(e=>{const lv=execEval(t,e).per[c.id]; return [e.id,fdate(e.fecha),e.aeronave||"",e.campana||"",`${fmt(e.valores[c.id])} ${c.unidad}`,lv?TEST_ST[lv].lbl:""];}))}`;}

/* ---- Vista ---- */
export function trSet(k,v){UI.tr[k]=v; if(k==="act") UI.tr.crit=""; renderAll();}
export function viewTendencias(){
  const f=UI.tr, H=trHistory(), P=H.pts;
  const NOMBRE={camp:"Campaña",sn:"Aeronave",act:"Actividad",tipo:"Tipo"};
  const sel=(k,opts)=>`<select class="inp" aria-label="${NOMBRE[k]||k}" data-cambio="trSet('${k}',this.value)">${opts.map(([v,l])=>`<option value="${esc(v)}" ${f[k]===v?"selected":""}>${esc(l)}</option>`).join("")}</select>`;
  const filt=`<div class="fbar" role="search">${sel("camp",[["","Todas las campañas"],["__ninguna","Sin campaña"],...(S.campanas||[]).map(c=>[c.id,`${c.id} · ${c.nombre}`])])}${sel("sn",[["","Todas las aeronaves"],...(S.aeronaves||[]).map(a=>[a.sn,a.sn])])}<span class="fcount">${pl(trExecs().length,"ejecución","ejecuciones")}</span></div>
    <p class="muted" style="margin:0;font-size:12.5px">Histórico calculado: el estado de cada fecha se reconstruye con las ejecuciones hasta ese día y las no conformidades tal como estaban. Se usan los requisitos actuales.${(f.camp||f.sn)?" Con filtros, solo cuenta la evidencia de las ejecuciones filtradas.":""}</p>`;
  if(!P.length) return filt+'<div class="panel p muted">Todavía no hay ejecuciones con estos filtros.</div>';
  const RK=[{l:"Verificados",c:"var(--ok)",v:p=>p.verde},{l:"Degradados",c:"var(--warn)",v:p=>p.ambar},{l:"Fallo",c:"var(--fail)",v:p=>p.rojo},{l:"Sin evidencia válida",c:"var(--none)",v:p=>p.pend}];
  const last=P[P.length-1], first=P[0], dv=last.verde-first.verde;
  const NK=[{l:"Bloqueantes abiertas",c:"var(--fail)",v:p=>p.nc.bloqueante},{l:"Degradantes abiertas",c:"var(--warn)",v:p=>p.nc.degradante},{l:"Sin impacto abiertas",c:"var(--none)",v:p=>p.nc.sin_impacto}];
  const hasNc=P.some(p=>p.nc.bloqueante+p.nc.degradante+p.nc.sin_impacto+p.nc.cerradas);
  const numCrit=t=>t.criterios.filter(x=>x.tipo!=="cual"), acts=S.ensayos.filter(t=>!esVeredicto(t)&&numCrit(t).length&&execsOf(t.id).length), t=acts.find(x=>x.id===f.act)||acts.slice().sort((a,b)=>execsOf(b.id).length-execsOf(a.id).length)[0], c=t&&(numCrit(t).find(x=>x.id===f.crit)||numCrit(t)[0]);
  return `<div class="stack">${filt}
    <div class="panel p stack"><div><h2 style="font-size:17px">Requisitos verificados en el tiempo</h2><p class="muted" style="margin:2px 0 0;font-size:13px"><b>${last.verde} de ${H.total}</b> verificados a ${fdate(last.d)}${last.conc?` (${last.conc} con concesión)`:""} · ${dv>=0?"+":""}${dv} desde ${fdate(first.d)}.</p></div>
      ${trStackBars(P,RK,"Requisitos por estado en cada fecha")}${trLegend(RK)}
      ${trTable(["Fecha","Verificados","Con concesión","Degradados","Fallo","Sin evidencia válida"],P.map(p=>[fdate(p.d),p.verde,p.conc,p.ambar,p.rojo,p.pend]))}</div>
    <div class="panel p stack"><div><h2 style="font-size:17px">No conformidades abiertas por nivel</h2><p class="muted" style="margin:2px 0 0;font-size:13px">${hasNc?`<b>${last.nc.bloqueante+last.nc.degradante+last.nc.sin_impacto} abiertas</b> y ${last.nc.cerradas} cerradas o anuladas a ${fdate(last.d)}.`:"Sin no conformidades registradas."}</p></div>
      ${hasNc?trStackBars(P,NK,"No conformidades abiertas por nivel en cada fecha")+trLegend(NK)+trTable(["Fecha","Bloqueantes","Degradantes","Sin impacto","Cerradas o anuladas"],P.map(p=>[fdate(p.d),p.nc.bloqueante,p.nc.degradante,p.nc.sin_impacto,p.nc.cerradas])):""}</div>
    <div class="panel p stack"><h2 style="font-size:17px">Evolución por criterio</h2>
      ${t?`<div class="fbar">${`<select class="inp" aria-label="Actividad" data-cambio="trSet('act',this.value)">${acts.map(x=>`<option value="${esc(x.id)}" ${x===t?"selected":""}>${esc(x.id)} · ${esc(x.nombre)}</option>`).join("")}</select><select class="inp" aria-label="Criterio" data-cambio="trSet('crit',this.value)">${t.criterios.map(x=>`<option value="${esc(x.id)}" ${x===c?"selected":""}>${esc(x.nombre)} (${esc(x.unidad)})</option>`).join("")}</select>`}</div>${trCritChart(t,c)}`:'<p class="muted" style="margin:0">Ninguna actividad con criterios medidos.</p>'}</div>
  </div>`;}
