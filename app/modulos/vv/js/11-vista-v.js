import { exponer } from './global.js';
import * as __este from './11-vista-v.js';
import {
  DEF_NIVELES, HEALTH, LVL_REQ, LVL_TEST, TEST_ST, TIPO_ABBR, TIPO_ACT, tipoOf, // 00-config.js
  C, S, UI, // 02-estado.js
  esc, worst, // 03-utilidades.js
  highlight, // 04-motor.js
  fActive, filterBar, primarySS, reqMatch, testMatch, topOf, // 08-indices.js
  legend, renderAll, // 10-render.js
  reqActivos, // 26-importacion.js
} from './vv.js';
exponer(__este);
/* ---------- Vista V ----------
   Cada nivel muestra sus requisitos (izquierda) y actividades (derecha). Si un nivel tiene más de
   V_AUTO elementos visibles, se agrupan por subsistema de primer nivel y se despliegan bajo demanda.
   Los enlaces entre grupos plegados se agregan (grosor según el número de enlaces, color del peor estado). */
export const V_AUTO=12;
export function vToggle(key){UI.vOpen=UI.vOpen||{}; UI.vOpen[key]=!vIsOpen(key); renderAll();}
export function vIsOpen(key){const o=UI.vOpen||{}; if(key in o) return o[key]; return !!(UI.vAll||(UI.focus&&UI.sel));}
export function vAll(on){UI.vAll=on; UI.vOpen={}; renderAll();}
export function viewV(){
  const L=(S.niveles||DEF_NIVELES).map(n=>[n.req,n.test]);
  const W=1100,NW=284,RH=30,PAD=38,M=14,ST=L.length>1?Math.min(66,Math.floor((W/2-NW-M-16)/(L.length-1))):0;
  const hl=highlight(), focus=!!(UI.focus&&hl);
  const visR=r=>reqMatch(r)&&(!focus||hl.ids.has(r.id)), visT=t=>testMatch(t)&&(!focus||hl.ids.has(t.id));
  const ssOrder=new Map(S.subsistemas.map((x,i)=>[x.id,i]));
  let y=8, bands="", labels="", nodes="", nTot=0, nVis=0; const pos={}, gpos={}, nodeKey={}, groups={};
  const healthOf=(kind,id)=>kind==="req"?C.reqEff[id]:C.test[id].h;
  L.forEach(([lr,lt],li)=>{
    const allR=reqActivos().filter(r=>r.nivel===lr), allT=S.ensayos.filter(t=>t.nivel===lt);
    const reqs=allR.filter(visR), tests=allT.filter(visT); nTot+=allR.length+allT.length; nVis+=reqs.length+tests.length;
    const xl=M+li*ST, xr=W-M-NW-li*ST;
    const side=(items,kind,lvKey)=>{
      if(items.length<=V_AUTO) return items.map(it=>({type:"item",it}));
      const by=new Map(); items.forEach(it=>{const g=topOf(kind==="req"?it.ss:primarySS(it)); if(!by.has(g)) by.set(g,[]); by.get(g).push(it);});
      const rows=[]; [...by.keys()].sort((a,b)=>(ssOrder.get(a)??999)-(ssOrder.get(b)??999)).forEach(g=>{const key=`${kind}|${lvKey}|${g}`, its=by.get(g), open=vIsOpen(key);
        groups[key]={kind,g,items:its,open}; rows.push({type:"group",key,g,items:its,open}); if(open) its.forEach(it=>rows.push({type:"item",it,key}));});
      return rows;};
    const left=side(reqs,"req",lr), right=side(tests,"test",lt);
    const n=Math.max(left.length,right.length,1), h=PAD+n*RH+6;
    bands+=`<rect class="band ${li%2?"b2":""}" x="0" y="${y}" width="${W}" height="${h}" rx="6"/>`;
    labels+=`<text class="lvl" x="${xl}" y="${y+24}">${esc(LVL_REQ[lr])} · ${reqs.length}${reqs.length!==allR.length?"/"+allR.length:""}</text><text class="lvl" x="${xr+NW}" y="${y+24}" text-anchor="end">${esc(LVL_TEST[lt])} · ${tests.length}${tests.length!==allT.length?"/"+allT.length:""}</text>`;
    const place=(rows,x,kind)=>rows.forEach((row,j)=>{const yy=y+PAD+j*RH;
      if(row.type==="group"){gpos[row.key]={x,y:yy}; if(!row.open) row.items.forEach(it=>nodeKey[it.id]=row.key); nodes+=groupNode(row,kind,x,yy);}
      else {const ind=row.key?14:0; pos[row.it.id]={x:x+(kind==="req"?ind:0),y:yy,w:NW-ind}; nodeKey[row.it.id]=row.it.id;}});
    place(left,xl,"req"); place(right,xr,"test");
    y+=h+6;
  });
  const H=y+18;
  const dimN=id=>hl&&!hl.ids.has(id)?"dim":"";
  function groupNode(row,kind,x,yy){
    const cnt={}; row.items.forEach(it=>{const h=healthOf(kind,it.id); cnt[h]=(cnt[h]||0)+1;});
    const worstH=Object.keys(cnt).reduce((a,b)=>worst(a,b),"verde"); const anyHl=!hl||row.items.some(it=>hl.ids.has(it.id));
    const name=(C.SS[row.g]||{nombre:row.g}).nombre, label=`${row.open?"▾":"▸"} ${name}`; const max=26, txt=label.length>max?label.slice(0,max-1)+"…":label;
    let bx=NW-74, bar=""; const order=["rojo","ambar","azul","gris","sincob","verde"], tot=row.items.length;
    order.forEach(h=>{if(!cnt[h]) return; const w=Math.max(2,Math.round(60*cnt[h]/tot)); bar+=`<rect class="mb h-${h}" style="fill:var(--h)" x="${bx}" y="8" width="${w}" height="6" rx="1"/>`; bx+=w;});
    const tip=`${name}: ${tot} ${kind==="req"?"requisitos":"actividades"} · `+order.filter(h=>cnt[h]).map(h=>`${HEALTH[h].lbl.toLowerCase()} ${cnt[h]}`).join(", ");
    return `<g class="vg h-${worstH} ${anyHl?"":"dim"}" data-kind="grp" data-id="${esc(row.key)}" transform="translate(${x},${yy})" tabindex="0" role="button" aria-expanded="${row.open}" aria-label="${esc(tip)}"><title>${esc(tip)}</title><rect class="bg" width="${NW}" height="22" rx="5"/><rect class="st" width="5" height="22" rx="2"/><text class="gtx" x="12" y="15">${esc(txt)}</text><text class="gct" x="${NW-80}" y="15" text-anchor="end">${tot}</text>${bar}</g>`;
  }
  // Enlaces requisito → actividad, agregados cuando algún extremo está plegado
  const agg=new Map();
  S.ensayos.forEach(t=>{const kt=nodeKey[t.id]; if(!kt) return; t.verifica.forEach(rid=>{const kr=nodeKey[rid]; if(!kr) return;
    const k=kr+"\u0001"+kt; let a=agg.get(k); if(!a){a={kr,kt,n:0,h:"verde",hi:false,pairs:[]}; agg.set(k,a);} a.n++; a.h=worst(a.h,C.test[t.id].h); a.pairs.push(rid+">"+t.id); if(hl&&hl.links.has(rid+">"+t.id)) a.hi=true;});});
  let links="";
  const P=k=>pos[k]?{x:pos[k].x,y:pos[k].y,w:pos[k].w}:gpos[k]?{x:gpos[k].x,y:gpos[k].y,w:NW}:null;
  S.requisitos.forEach(r=>{if(!r.padre||!pos[r.padre]||!pos[r.id]) return; const a=pos[r.padre],b=pos[r.id]; const k="d:"+r.id;
    links+=`<path class="dl ${hl?(hl.links.has(k)?"hi":"dim"):""}" d="M${a.x+10},${a.y+22} V${b.y+11} H${b.x}"/>`;});
  agg.forEach(a=>{const A=P(a.kr), B=P(a.kt); if(!A||!B) return; const x1=A.x+A.w,y1=A.y+11,x2=B.x,y2=B.y+11,mx=(x1+x2)/2;
    const sw=a.n>1?Math.min(7,1.6+Math.log2(a.n)*1.2):1.6;
    links+=`<path class="vl h-${a.h} ${hl?(a.hi?"hi":"dim"):""}" style="stroke-width:${sw.toFixed(1)}px" d="M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}"><title>${a.n} ${a.n===1?"enlace":"enlaces"}</title></path>`;});
  const node=(kind,id,label,h,tag,full,extra)=>{
    const p=pos[id], NWi=p.w; const idw=id.length*7.1+18; const room=NWi-idw-(tag?46:10); const max=Math.max(6,Math.floor(room/6.1));
    const txt=label.length>max?label.slice(0,max-1)+"…":label; const sel=UI.sel&&UI.sel.id===id?"sel":"";
    return `<g class="vn h-${h} ${dimN(id)} ${sel} ${extra||""}" data-kind="${kind}" data-id="${esc(id)}" transform="translate(${p.x},${p.y})" tabindex="0" role="button" aria-label="${esc(id+" "+full)}"><title>${esc(full)}</title><rect class="bg" width="${NWi}" height="22" rx="5"/><rect class="st" width="5" height="22" rx="2"/><text class="nid" x="12" y="15">${esc(id)}</text><text class="ntx" x="${idw}" y="15">${esc(txt)}</text>${tag?`<text class="ntag" x="${NWi-8}" y="15" text-anchor="end">${esc(tag)}</text>`:""}</g>`;
  };
  S.requisitos.forEach(r=>{if(pos[r.id]) nodes+=node("req",r.id,r.texto,C.reqEff[r.id],r.ss.split("-").pop(),`${r.texto} · ${HEALTH[C.reqEff[r.id]].lbl}`);});
  S.ensayos.forEach(t=>{if(pos[t.id]){const ty=tipoOf(t); nodes+=node("test",t.id,t.nombre,C.test[t.id].h,TIPO_ABBR[ty]||t.entorno,`${TIPO_ACT[ty]}: ${t.nombre} · ${TEST_ST[C.test[t.id].st].lbl}`,ty!=="ensayo"?"act":"");}});
  const titles=`<text class="vtitle" x="${M}" y="${H-4}">← Definición y descomposición</text><text class="vtitle" x="${W-M}" y="${H-4}" text-anchor="end">Integración, verificación y validación →</text>`;
  const hasGroups=Object.keys(groups).length>0;
  return `${filterBar(fActive()||focus?`${nVis} de ${nTot} elementos`:"")}
  <div class="toolbar">
    <button class="btn" aria-pressed="${UI.fit}" onclick="UI.fit=!UI.fit;renderAll()">${UI.fit?"Ver a tamaño real":"Ajustar al ancho"}</button>
    ${hasGroups||UI.vAll?`<button class="btn" onclick="vAll(true)">Desplegar todo</button><button class="btn" onclick="vAll(false)">Plegar todo</button>`:""}
    ${UI.sel?`<button class="btn" aria-pressed="${!!UI.focus}" onclick="UI.focus=!UI.focus;renderAll()">${UI.focus?"Ver todo":"Modo foco"}</button><button class="btn" onclick="UI.focus=false;closeDrawer()">Quitar resaltado</button>`:""}
    <button class="btn" onclick="openReqEditor(null)">Nuevo requisito</button><button class="btn" onclick="openTestEditor(null)">Nueva actividad</button>
  </div>
  <p class="muted" style="margin:0;font-size:13px">${hasGroups?"Los niveles con muchos elementos se agrupan por subsistema: pulsa un grupo para desplegarlo. ":""}Pulsa un requisito o una actividad para ver su cadena y el impacto de un fallo${UI.sel?"; el modo foco muestra solo esa cadena":""}.</p>
  ${legend()}
  <div class="panel vwrap"><svg class="v" viewBox="0 0 ${W} ${H}" ${UI.fit?'width="100%"':`width="${W}" height="${H}"`} role="img" aria-label="Diagrama en V de requisitos y actividades de verificación">${bands}${labels}${links}${nodes}${titles}</svg></div>`;
}
