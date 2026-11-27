import { exponer } from './global.js';
import * as __este from './36-informes.js';
import {
  HEALTH, LVL_REQ, LVL_TEST, METODO, TEST_ST, TIPO_ACT, VEREDICTO, esVeredicto, tipoOf, // 00-config.js
  C, S, UI, // 02-estado.js
  esc, fdt, fmt, pl, sym, tchip, // 03-utilidades.js
  execEval, execsOf, validity, validityInfo, // 04-motor.js
  openModal, renderModal, // 09-gestion.js
  exById, // 17-detalle.js
  rolName, // 18-roles-aeronaves.js
  buildFinal, // 21-documentos.js
  ensureXlsx, fileStamp, matrixRows, toCSV, // 24-matriz.js
  campById, campExecs, campName, // 25-campanas.js
  reqActivos, // 26-importacion.js
  ncCsvRows, // 27-nc.js
  sha256Bytes, toast, // 30-cripto.js
  execHash, firmaState, isClosed, // 32-firmas.js
  ensurePdf, latin, loadScript, packageOf, saveFile, // 35-exportacion.js
} from './vv.js';
exponer(__este);
/* ---------- Fase C: PDF con portada, índice y hoja de firmas · Word editable · Excel de resultados · ZIP de evidencias ---------- */
export const PDF_ACC=[13,104,112], PDF_GR=[95,105,104];

/* ===== PDF ===== */
export function docToPdf(J,d){
  const doc=new J({unit:"pt",format:"a4",compress:true}), W=doc.internal.pageSize.getWidth(), H=doc.internal.pageSize.getHeight();
  const M=50, TOP=72, BOT=H-52, CW=W-2*M;
  const parts=d.secciones.filter(s=>s.part&&!s.hoja), hoja=d.secciones.filter(s=>s.hoja);
  const conHoja=hoja.length>0||!!d.hojaFirmas, cover=!!d.portada||parts.length>=2;
  const pt=d.portada||{}, proj=pt.proyecto||(S.proyecto&&S.proyecto.nombre)||"";
  const toc=[]; let y=TOP;
  const font=(size,style,color)=>{doc.setFont("helvetica",style||"normal"); doc.setFontSize(size); doc.setTextColor(...(color||[20,20,20]));};
  const newPage=()=>{doc.addPage(); y=TOP;};
  const need=h=>{if(y+h>BOT) newPage();};
  const text=(s,size,style,color,ind)=>{ind=ind||0; font(size,style,color); doc.splitTextToSize(latin(s),CW-ind).forEach(l=>{need(size*1.4); doc.text(l,M+ind,y+size); y+=size*1.4;});};
  const tbl=(head,body,opt)=>{doc.autoTable(Object.assign({startY:y,head:head?[head.map(latin)]:undefined,body:body.map(r=>r.map(c=>latin(c))),margin:{left:M,right:M,top:TOP,bottom:H-BOT},
    styles:{fontSize:8,cellPadding:3.2,overflow:"linebreak",textColor:20,lineColor:[205,214,213],lineWidth:.5},headStyles:{fillColor:[232,240,240],textColor:[13,60,64],fontStyle:"bold"},theme:"grid"},opt||{})); y=doc.lastAutoTable.finalY+10;};
  const kvT=kv=>tbl(null,kv,{columnStyles:{0:{fontStyle:"bold",cellWidth:150,fillColor:[246,249,249]}}});
  const mark=(t,lvl)=>toc.push({t,lvl:lvl||1,p:doc.getNumberOfPages(),y});

  /* Portada */
  let tocStart=0, tocPages=0;
  if(cover){
    doc.setFillColor(...PDF_ACC); doc.rect(0,0,W,10,"F");
    y=120; font(10,"bold",PDF_ACC); doc.text(latin(proj).toUpperCase(),M,y);
    y+=22; font(9,"normal",PDF_GR); doc.text(latin(d.codigo||""),M,y);
    y+=18; font(28,"bold"); doc.splitTextToSize(latin(d.titulo),CW).forEach(l=>{y+=30; doc.text(l,M,y);});
    if(pt.actividad){y+=10; font(14,"normal",[45,55,54]); doc.splitTextToSize(latin(pt.actividad),CW).forEach(l=>{y+=19; doc.text(l,M,y);});}
    y+=26; const lbl=d.borrador?"BORRADOR":"FINAL", col=d.borrador?[194,115,0]:[29,135,73];
    font(10,"bold",[255,255,255]); const bw=doc.getTextWidth(lbl)+22; doc.setFillColor(...col); doc.roundedRect(M,y,bw,20,4,4,"F"); doc.text(lbl,M+11,y+13.5);
    if(pt.estado){font(10,"normal",[45,55,54]); doc.text(latin("Estado de la actividad: "+pt.estado),M+bw+12,y+13.5);}
    y+=40;
    const head=d.secciones[0]&&d.secciones[0].kv&&!d.secciones[0].part?d.secciones[0].kv:[];
    kvT([...head,["Código del documento",d.codigo||""],["Versión",String(d.v||1)],["Generado",fdt(d.en)],...(d.huella?[["Huella del contenido (SHA-256)",d.huella]]:[])]);
    if(d.borrador&&(d.motivos||[]).length){y+=4; text("Motivos del borrador: "+d.motivos.join("; ")+".",9,"bold",[150,85,0]);}
    font(8,"normal",PDF_GR); doc.splitTextToSize(latin("Documento generado por Trazabilidad V&V. La validez de las firmas electrónicas se comprueba con el paquete de verificación de la ejecución; la huella SHA-256 identifica el contenido firmado."),CW).forEach((l,i)=>doc.text(l,M,H-70+i*11));
    const entries=parts.length+(conHoja?1:0); tocPages=Math.max(1,Math.ceil(entries/34));
    tocStart=2; for(let i=0;i<tocPages;i++) doc.addPage();
    newPage();
  } else {
    font(8,"normal",PDF_GR); doc.text(latin(d.codigo||""),M,y); y+=8; text(d.titulo,18,"bold");
    font(8,"normal",PDF_GR); doc.text(latin(`Versión ${d.v||1}${d.borrador?" · BORRADOR":""} · generado ${fdt(d.en)}`),M,y+8); y+=16;
    doc.setDrawColor(20); doc.line(M,y,W-M,y); y+=12;
    if(d.borrador&&(d.motivos||[]).length) text("Borrador: "+d.motivos.join("; "),9,"bold",[150,85,0]);
  }

  /* Contenido */
  const body=cover?d.secciones.filter((s,i)=>!(i===0&&s.kv&&!s.part)):d.secciones;
  const renderSec=sc=>{
    if(sc.part){ if(y>TOP) y+=10; need(70); mark(sc.part,1); font(13,"bold",PDF_ACC); doc.splitTextToSize(latin(sc.part),CW).forEach(l=>{doc.text(l,M,y+13); y+=17;}); doc.setDrawColor(...PDF_ACC); doc.setLineWidth(.8); doc.line(M,y+2,W-M,y+2); doc.setLineWidth(.5); y+=10; }
    if(sc.sub) text(sc.sub,8,"italic",PDF_GR);
    if(sc.h){y+=4; need(40); text(sc.h.toUpperCase(),8.5,"bold",[55,70,69]);}
    if(sc.kv) kvT(sc.kv); if(sc.p) text(sc.p,9.5); if(sc.list) sc.list.forEach((x,i)=>text(`${i+1}. ${x}`,9.5,"normal",null,6)); if(sc.table) tbl(sc.table.cols,sc.table.rows);
    if(sc.firmas) sc.firmas.forEach(f=>{const o=typeof f==="string"?{lbl:f,nombre:""}:f; text(`${o.lbl}: ${o.nombre||"________________"}    Firma: ______________    Fecha: __________`,9.5);});
  };
  body.filter(s=>!s.hoja).forEach(renderSec);

  /* Hoja de firmas */
  if(conHoja){
    newPage(); mark("Hoja de firmas",1); font(16,"bold",PDF_ACC); doc.text("Hoja de firmas",M,y+16); y+=30;
    hoja.forEach(sc=>{const c=Object.assign({},sc); delete c.part; renderSec(c);});
    const roles=(d.hojaFirmas&&d.hojaFirmas.roles)||[];
    if(roles.length){
      y+=6; text("FIRMA MANUSCRITA O CUALIFICADA",8.5,"bold",[55,70,69]);
      text(d.hojaFirmas.cualificada?"Este proyecto exige firma cualificada: firma este PDF con tu certificado (por ejemplo, con AutoFirma) y súbelo a la ejecución.":"Espacio opcional para firma manuscrita. Las firmas electrónicas de la tabla anterior son las que cierran la ejecución.",8.5,"normal",PDF_GR);
      y+=4; const bw=(CW-12)/2, bh=74;
      roles.forEach((r,i)=>{const col=i%2; if(col===0) need(bh+10); const x=M+col*(bw+12);
        doc.setDrawColor(170,180,179); doc.rect(x,y,bw,bh);
        font(8.5,"bold",[30,40,39]); doc.text(latin(r.lbl),x+8,y+14,{maxWidth:bw-16});
        font(8.5,"normal",[45,55,54]); doc.text(latin(r.nombre||"Nombre: ______________________"),x+8,y+28,{maxWidth:bw-16});
        font(7.5,"normal",PDF_GR); doc.text("Firma",x+8,y+bh-8); doc.text("Fecha",x+bw-70,y+bh-8);
        if(col===1||i===roles.length-1) y+=bh+10;});
    }
  }

  /* Índice */
  if(cover){
    const n0=doc.getNumberOfPages(); let tp=tocStart; doc.setPage(tp); y=TOP;
    font(16,"bold",PDF_ACC); doc.text("Índice",M,y+16); y+=34;
    toc.forEach(en=>{ if(y>BOT-14&&tp<tocStart+tocPages-1){tp++; doc.setPage(tp); y=TOP;}
      font(10,en.lvl===1?"normal":"normal",[25,35,34]); const pg=String(en.p), tw=doc.getTextWidth(pg); const tl=doc.splitTextToSize(latin(en.t),CW-60)[0];
      doc.text(tl,M,y+10); doc.text(pg,W-M-tw,y+10);
      const lw=doc.getTextWidth(tl); doc.setDrawColor(200,208,207); doc.setLineDashPattern([1,2],0); doc.line(M+lw+6,y+9,W-M-tw-6,y+9); doc.setLineDashPattern([],0);
      try{doc.link(M,y,CW,14,{pageNumber:en.p});}catch(e){}
      y+=18;});
    try{toc.forEach(en=>doc.outline.add(null,latin(en.t),{pageNumber:en.p}));}catch(e){}
    doc.setPage(n0);
  }

  /* Cabecera, pie y marca de agua */
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){ doc.setPage(i);
    if(d.borrador){try{doc.saveGraphicsState(); doc.setGState(new doc.GState({opacity:.07})); font(96,"bold",[194,115,0]); doc.text("BORRADOR",W/2,H/2,{align:"center",angle:35}); doc.restoreGraphicsState();}catch(e){}}
    if(cover&&i===1) continue;
    font(7.5,"normal",PDF_GR); doc.text(latin(d.codigo||""),M,40); const pr=latin(proj); doc.text(pr,W-M-doc.getTextWidth(pr),40);
    doc.setDrawColor(215,222,221); doc.line(M,48,W-M,48);
    doc.line(M,H-38,W-M,H-38); doc.text(latin(d.huella?"Huella "+d.huella.slice(0,24)+"…":(d.borrador?"Borrador":"")),M,H-26);
    const pg=`Página ${i} de ${n}`; doc.text(latin(pg),W-M-doc.getTextWidth(latin(pg)),H-26);
  }
  return doc.output("blob");
}

/* ===== Word (.docx) sin dependencias salvo JSZip ===== */
export const CDN_JSZIP="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
export async function ensureZip(){if(!window.JSZip) await loadScript(CDN_JSZIP); if(!window.JSZip) throw new Error("No se pudo cargar el compresor ZIP."); return window.JSZip;}
export const xe=s=>String(s??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
export function wRun(t,o){o=o||{}; const pr=(o.b?"<w:b/>":"")+(o.i?"<w:i/>":"")+(o.c?`<w:color w:val="${o.c}"/>`:"")+(o.sz?`<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>`:"");
  return String(t??"").split("\n").map((l,i)=>(i?"<w:r><w:br/></w:r>":"")+`<w:r>${pr?`<w:rPr>${pr}</w:rPr>`:""}<w:t xml:space="preserve">${xe(l)}</w:t></w:r>`).join("");}
export function wP(t,o){o=o||{}; const pp=(o.style?`<w:pStyle w:val="${o.style}"/>`:"")+(o.keep?"<w:keepNext/>":"")+(o.pb?"<w:pageBreakBefore/>":"")+(o.jc?`<w:jc w:val="${o.jc}"/>`:"")+(o.sp!==undefined?`<w:spacing w:after="${o.sp}"/>`:"")+(o.ind?`<w:ind w:left="${o.ind}" w:hanging="300"/>`:"");
  return `<w:p>${pp?`<w:pPr>${pp}</w:pPr>`:""}${o.raw||wRun(t,o)}</w:p>`;}
export const W_TW=9638;
export function wTable(cols,rows,o){o=o||{}; const n=Math.max(1,(cols||rows[0]||[""]).length); const widths=o.widths||Array(n).fill(Math.floor(W_TW/n));
  const b=`<w:tblBorders>${["top","left","bottom","right","insideH","insideV"].map(k=>`<w:${k} w:val="single" w:sz="4" w:space="0" w:color="C9D3D2"/>`).join("")}</w:tblBorders>`;
  const cell=(t,i,hdr,first)=>`<w:tc><w:tcPr><w:tcW w:w="${widths[i]||widths[0]}" w:type="dxa"/>${hdr?'<w:shd w:val="clear" w:color="auto" w:fill="E6EFEF"/>':first&&o.kv?'<w:shd w:val="clear" w:color="auto" w:fill="F4F8F8"/>':""}</w:tcPr>${wP(t,{b:hdr||(first&&o.kv),sz:18,sp:0})}</w:tc>`;
  const tr=(r,hdr)=>`<w:tr>${hdr?"<w:trPr><w:tblHeader/></w:trPr>":o.h?`<w:trPr><w:trHeight w:val="${o.h}"/></w:trPr>`:""}${r.map((c,i)=>cell(c,i,hdr,i===0)).join("")}</w:tr>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${W_TW}" w:type="dxa"/>${b}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(w=>`<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${cols?tr(cols,true):""}${rows.map(r=>tr(r.map(c=>c??""),false)).join("")}</w:tbl>`+wP("",{sp:80});}
export function docXml(d){
  const pt=d.portada||{}, proj=pt.proyecto||(S.proyecto&&S.proyecto.nombre)||"", parts=d.secciones.filter(s=>s.part&&!s.hoja), hoja=d.secciones.filter(s=>s.hoja);
  const cover=!!d.portada||parts.length>=2, conHoja=hoja.length>0||!!d.hojaFirmas; let x="";
  const sec=sc=>{let o="";
    if(sc.part) o+=wP(sc.part,{style:"Heading1"}); if(sc.sub) o+=wP(sc.sub,{i:true,c:"5F6968",sz:16});
    if(sc.h) o+=wP(sc.h,{style:"Heading2"}); if(sc.kv) o+=wTable(null,sc.kv,{kv:true,widths:[3000,W_TW-3000]});
    if(sc.p) o+=wP(sc.p); if(sc.list) sc.list.forEach((it,i)=>{o+=wP(`${i+1}. ${it}`,{ind:360,sp:60});});
    if(sc.table) o+=wTable(sc.table.cols,sc.table.rows);
    if(sc.firmas) sc.firmas.forEach(f=>{const q=typeof f==="string"?{lbl:f,nombre:""}:f; o+=wP(`${q.lbl}: ${q.nombre||"________________"}    Firma: ______________    Fecha: __________`);});
    return o;};
  if(cover){
    x+=wP(proj.toUpperCase(),{b:true,c:"0D6870",sz:20,sp:120})+wP(d.codigo||"",{c:"5F6968",sz:18})+wP(d.titulo,{style:"Title"});
    if(pt.actividad) x+=wP(pt.actividad,{style:"Subtitle"});
    x+=wP("",{raw:wRun(d.borrador?"BORRADOR":"FINAL",{b:true,c:d.borrador?"C27300":"1D8749",sz:24})+(pt.estado?wRun("   Estado de la actividad: "+pt.estado,{sz:20}):""),sp:240});
    const head=d.secciones[0]&&d.secciones[0].kv&&!d.secciones[0].part?d.secciones[0].kv:[];
    x+=wTable(null,[...head,["Código del documento",d.codigo||""],["Versión",String(d.v||1)],["Generado",fdt(d.en)],...(d.huella?[["Huella del contenido (SHA-256)",d.huella]]:[])],{kv:true,widths:[3000,W_TW-3000]});
    if(d.borrador&&(d.motivos||[]).length) x+=wP("Motivos del borrador: "+d.motivos.join("; ")+".",{b:true,c:"965500"});
    x+=wP("Índice",{style:"TOCHeading",pb:true});
    const ents=[...parts.map(s=>s.part),...(conHoja?["Hoja de firmas"]:[])]; if(!ents.length) ents.push("");
    const B='<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r><w:r><w:instrText xml:space="preserve"> TOC \\o "1-1" \\h \\z \\u </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>', E='<w:r><w:fldChar w:fldCharType="end"/></w:r>';
    ents.forEach((t,i)=>{x+=`<w:p><w:pPr><w:pStyle w:val="TOC1"/></w:pPr>${i===0?B:""}${wRun(t)}${i===ents.length-1?E:""}</w:p>`;});
    x+=wP("Los números de página se completan al actualizar el índice: clic derecho › Actualizar campo, o F9.",{i:true,c:"5F6968",sz:16});
    x+=wP("",{pb:true,sp:0});
  } else {
    x+=wP(d.codigo||"",{c:"5F6968",sz:16})+wP(d.titulo,{style:"Title"})+wP(`Versión ${d.v||1}${d.borrador?" · BORRADOR":""} · generado ${fdt(d.en)}`,{c:"5F6968",sz:16});
  }
  const body=cover?d.secciones.filter((s,i)=>!(i===0&&s.kv&&!s.part)):d.secciones;
  body.filter(s=>!s.hoja).forEach(sc=>{x+=sec(sc);});
  if(conHoja){
    x+=wP("Hoja de firmas",{style:"Heading1",pb:true}); hoja.forEach(sc=>{const c=Object.assign({},sc); delete c.part; x+=sec(c);});
    const roles=(d.hojaFirmas&&d.hojaFirmas.roles)||[];
    if(roles.length){x+=wP("Firma manuscrita o cualificada",{style:"Heading2"});
      x+=wTable(["Rol","Persona","Firma","Fecha"],roles.map(r=>[r.lbl,r.nombre||"",""," "]),{widths:[2600,2600,2938,1500],h:900});}
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${x}<w:sectPr><w:headerReference w:type="default" r:id="rIdH"/><w:footerReference w:type="default" r:id="rIdF"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/>${cover?"<w:titlePg/>":""}</w:sectPr></w:body></w:document>`;
}
export const DOCX_STYLES=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="es-ES"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr><w:rPr><w:b/><w:sz w:val="52"/><w:szCs w:val="52"/><w:color w:val="142120"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="240"/></w:pPr><w:rPr><w:sz w:val="28"/><w:szCs w:val="28"/><w:color w:val="2D3736"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="120"/><w:pBdr><w:bottom w:val="single" w:sz="8" w:space="2" w:color="0D6870"/></w:pBdr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:szCs w:val="28"/><w:color w:val="0D6870"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:caps/><w:sz w:val="18"/><w:szCs w:val="18"/><w:color w:val="374645"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TOCHeading"><w:name w:val="TOC Heading"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="200"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/><w:szCs w:val="32"/><w:color w:val="0D6870"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="TOC1"><w:name w:val="toc 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9628"/></w:tabs><w:spacing w:after="60"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="16"/><w:color w:val="5F6968"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Footer"><w:name w:val="footer"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="16"/><w:color w:val="5F6968"/></w:rPr></w:style></w:styles>`;
export async function docToDocx(d,Z){
  Z=Z||await ensureZip(); const z=new Z(), proj=(d.portada&&d.portada.proyecto)||(S.proyecto&&S.proyecto.nombre)||"";
  const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  z.file("[Content_Types].xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
  z.file("_rels/.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  z.file("docProps/core.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe(d.titulo)}</dc:title><dc:subject>${xe(d.codigo||"")}</dc:subject><dc:creator>Trazabilidad V&amp;V</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${xe((d.en||new Date().toISOString()).replace(/\.\d+Z$/,"Z"))}</dcterms:created></cp:coreProperties>`);
  z.file("word/_rels/document.xml.rels",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdT" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rIdH" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`);
  z.file("word/settings.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ${NS}><w:updateFields w:val="true"/><w:defaultTabStop w:val="708"/><w:lang w:val="es-ES"/></w:settings>`);
  z.file("word/styles.xml",DOCX_STYLES);
  z.file("word/header1.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}><w:p><w:pPr><w:pStyle w:val="Header"/><w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs></w:pPr>${wRun(d.codigo||"")}<w:r><w:tab/></w:r>${wRun(proj+(d.borrador?" · BORRADOR":""),d.borrador?{b:true,c:"C27300"}:{})}</w:p></w:hdr>`);
  z.file("word/footer1.xml",`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}><w:p><w:pPr><w:pStyle w:val="Footer"/><w:tabs><w:tab w:val="right" w:pos="9638"/></w:tabs></w:pPr>${wRun(d.huella?"Huella "+d.huella.slice(0,24)+"…":"")}<w:r><w:tab/></w:r>${wRun("Página ")}<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>${wRun(" de ")}<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`);
  z.file("word/document.xml",docXml(d));
  return z.generateAsync({type:"blob",mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",compression:"DEFLATE"});
}
export function reportOf(t,e){const d=buildFinal(t,e); const v=(e.informe&&e.informe.v)||1; d.codigo=`INF-${t.id}-${e.id}-v${v}`; d.v=v; d.en=new Date().toISOString(); d.huella=execHash(t,e); return d;}
export async function exportWord(eid){const e=exById(eid), t=e&&S.ensayos.find(x=>x.id===e.ensayo); if(!t) return;
  try{const d=reportOf(t,e); await saveFile(d.codigo+".docx",await docToDocx(d));}catch(err){toast(err.message||"No se pudo generar el Word.");}}
export async function exportDocWord(){const d=UI.doc&&UI.doc.d; if(!d) return; try{await saveFile((d.codigo||"documento")+".docx",await docToDocx(d));}catch(err){toast(err.message||"No se pudo generar el Word.");}}

/* ===== Excel de resultados ===== */
export function execState(t,e){const ev=execEval(t,e), v=validity(e); return e.bloqueado?"BLOQ":v==="INVAL"?"INVAL":v==="PEND"?"PEND":(ev.lvl||"PEND");}
export function resultsSheets(execs){
  const R=reqActivos(), A=S.ensayos, inSet=execs?new Set(execs.map(e=>e.id)):null, E=(S.ejecuciones||[]).filter(e=>!inSet||inSet.has(e.id));
  const ver=R.filter(r=>C.reqEff[r.id]==="verde").length, sinc=R.filter(r=>!C.reqCov[r.id]).length;
  const resumen=[["Proyecto",S.proyecto.nombre],["Fase",S.proyecto.fase||""],["Generado",fdt(new Date().toISOString())],[],["Requisitos",R.length],["Verificados",ver],["Sin cobertura",sinc],["Actividades",A.length],["Ejecuciones incluidas",E.length],["Ejecuciones cerradas (firmadas)",E.filter(e=>{const t=C.TT[e.ensayo]; return t&&isClosed(t,e);}).length]];
  const {head:mh,rows:mr}=matrixRows();
  const req=[["Requisito","Texto","Nivel","Subsistema","Criticidad","Método","Estado","NC que restringen","Concesión","Con cobertura","Actividades","Revisión"],...R.map(r=>[r.id,r.texto,LVL_REQ[r.nivel]||r.nivel,r.ss,r.crit,METODO[r.metodo]||r.metodo,HEALTH[C.reqEff[r.id]].lbl,(C.reqNc[r.id]||[]).join(", "),(C.reqConc[r.id]||[]).join(", "),C.reqCov[r.id]?"Sí":"No",(C.testsOfReq[r.id]||[]).join(", "),r.rev||1])];
  const act=[["Actividad","Nombre","Tipo","Nivel","Entorno","Verifica","Subsistemas","Estado","Ejecuciones","Última ejecución"],...A.map(t=>{const ct=C.test[t.id]; return [t.id,t.nombre,TIPO_ACT[tipoOf(t)],LVL_TEST[t.nivel]||t.nivel,t.entorno,(t.verifica||[]).join(", "),(t.subsistemas||[]).join(", "),TEST_ST[ct.st].lbl,execsOf(t.id).length,ct.exec?ct.exec.fecha:""];})];
  const ej=[["Ejecución","Actividad","Campaña","Fecha","Aeronave","HW","SW","Validez","Resultado","Puntuación","Veredicto","Cerrada","Firmas","Huella SHA-256"]], med=[["Ejecución","Actividad","Fecha","Aeronave","Criterio","Unidad","Objetivo","Aceptable","Límite","Medido","Nivel"]], fir=[["Ejecución","Actividad","Rol","Persona","Fecha","Estado de la firma","Huella de la clave"]];
  E.forEach(e=>{const t=C.TT[e.ensayo]; if(!t) return; const ev=execEval(t,e), h=execHash(t,e), [v]=validityInfo(e);
    ej.push([e.id,t.id,campName(e.campana),e.fecha||"",e.aeronave||"",e.hw||"",e.sw||"",{OK:"Válida",INVAL:"No válida",PEND:"Pendiente"}[v]||v,TEST_ST[execState(t,e)].lbl,ev.score??"",esVeredicto(t)?(VEREDICTO[e.veredicto]||""):"",isClosed(t,e)?"Sí":"No",(e.firmas||[]).length,h]);
    if(!esVeredicto(t)) t.criterios.forEach(c=>{const val=(e.valores||{})[c.id]; med.push([e.id,t.id,e.fecha||"",e.aeronave||"",c.nombre,c.unidad,`${sym(c)} ${fmt(c.obj)}`,`${sym(c)} ${fmt(c.acc)}`,`${sym(c)} ${fmt(c.lim)}`,typeof val==="number"?val:(val??""),ev.per[c.id]?TEST_ST[ev.per[c.id]].lbl:""]);});
    (e.firmas||[]).forEach(f=>fir.push([e.id,t.id,rolName(f.rol),f.nombre||"",fdt(f.fecha),firmaState(t,e,f,h)[1],f.fp||""]));});
  return [["Resumen",resumen,[34,40]],["Matriz",[mh,...mr],null],["Requisitos",req,[12,60,14,12,12,14,14,18,14,12,30,9]],["Actividades",act,[12,40,14,14,12,30,24,16,11,14]],["Ejecuciones",ej,[14,12,30,12,12,14,14,12,16,11,12,9,8,66]],["Campañas",campSheet(inSet),[10,34,40,12,12,20,12,12,10,10,10,12]],["Medidas",med,[14,12,12,12,30,10,12,12,12,10,16]],["Firmas",fir,[14,12,28,22,18,26,30]],["No conformidades",(r=>[r.head,...r.rows])(ncCsvRows()),[9,40,50,14,18,24,16,12,11,11,10,12,24,20,10,30,30,30,12,16,9]]];
}
export function campSheet(inSet){const rows=[["Campaña","Nombre","Objetivo","Desde","Hasta","Aeronaves","Estado","Ejecuciones","OK","Degradado","Fallo","Cerradas"]];
  (S.campanas||[]).forEach(c=>{const E=campExecs(c.id).filter(e=>!inSet||inSet.has(e.id)); if(inSet&&!E.length) return; let ok=0,dg=0,fa=0,cl=0;
    E.forEach(e=>{const t=C.TT[e.ensayo]; if(!t) return; const s=execState(t,e); if(s==="OK"||s==="DESV") ok++; else if(s==="DEG") dg++; else if(s==="FALLO") fa++; if(isClosed(t,e)) cl++;});
    rows.push([c.id,c.nombre,c.objetivo||"",c.desde||"",c.hasta||"",(c.aeronaves||[]).join(", "),c.estado==="cerrada"?"Cerrada":"Abierta",E.length,ok,dg,fa,cl]);});
  return rows;}
export function resultsWorkbook(X,execs){const wb=X.utils.book_new();
  resultsSheets(execs).forEach(([name,aoa,w])=>{const ws=X.utils.aoa_to_sheet(aoa); const nc=Math.max(...aoa.map(r=>r.length));
    ws["!cols"]=(w||Array(nc).fill(16)).map(x=>({wch:x})); if(name!=="Resumen"&&aoa.length>1) ws["!autofilter"]={ref:X.utils.encode_range({s:{r:0,c:0},e:{r:aoa.length-1,c:nc-1}})};
    X.utils.book_append_sheet(wb,ws,name);});
  return X.write(wb,{type:"array",bookType:"xlsx"});}
export const projSlug=()=>(S.proyecto.nombre||"proyecto").replace(/[^A-Za-z0-9]+/g,"_");
export async function exportResultsXLSX(){try{const X=await ensureXlsx(); await saveFile(`Resultados-${projSlug()}-${fileStamp()}.xlsx`,new Blob([resultsWorkbook(X)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));}catch(e){toast(e.message||"No se pudo generar el Excel.");}}

/* ===== ZIP de evidencias por campaña o número de serie ===== */
UI.zip=UI.zip||{camp:"",sn:"",ent:"",tipo:"",desde:"",hasta:"",ultima:false,nombre:"",pdf:true,docx:true,xlsx:true,json:true};
export function zipExecs(){const z=UI.zip; let E=(S.ejecuciones||[]).filter(e=>{const t=C.TT[e.ensayo]; if(!t) return false;
    if(z.camp==="__ninguna"){if(e.campana) return false;} else if(z.camp&&e.campana!==z.camp) return false;
    if(z.sn==="__ninguna"){if(e.aeronave) return false;} else if(z.sn&&e.aeronave!==z.sn) return false;
    if(z.ent&&t.entorno!==z.ent) return false; if(z.tipo&&tipoOf(t)!==z.tipo) return false;
    if(z.desde&&(e.fecha||"")<z.desde) return false; if(z.hasta&&(e.fecha||"")>z.hasta) return false; return true;});
  if(z.ultima){const last={}; E.forEach(e=>{const p=last[e.ensayo]; if(!p||(e.fecha||"")>=(p.fecha||"")) last[e.ensayo]=e;}); E=Object.values(last);}
  return E.sort((a,b)=>String(a.ensayo).localeCompare(String(b.ensayo))||String(a.fecha).localeCompare(String(b.fecha)));}
export function setZip(k,v){UI.zip[k]=v; renderModal();}
export function zipDialog(){const z=UI.zip, E=zipExecs(), ents=[...new Set(S.ensayos.map(t=>t.entorno).filter(Boolean))].sort(), tipos=[...new Set(S.ensayos.map(tipoOf))];
  const sel=(k,opts)=>`<select class="inp" onchange="setZip('${k}',this.value)">${opts.map(([v,l])=>`<option value="${esc(v)}" ${z[k]===v?"selected":""}>${esc(l)}</option>`).join("")}</select>`;
  const chk=(k,l)=>`<label class="zchk"><input type="checkbox" ${z[k]?"checked":""} onchange="setZip('${k}',this.checked)"> ${esc(l)}</label>`;
  const nPdf=E.length*((z.pdf?1:0)+(z.docx?1:0)), busy=UI.zipBusy;
  return `<p class="muted" style="margin:0 0 8px;font-size:13px">Agrupa las evidencias de una campaña o de un número de serie en un único ZIP con un manifiesto SHA-256 de cada fichero.</p>
  <div class="grid2">
    <label class="f">Nombre del paquete (opcional)<input class="inp" value="${esc(z.nombre)}" placeholder="Se usa en el nombre del ZIP" onchange="setZip('nombre',this.value)"></label>
    <label class="f">Campaña<select class="inp" onchange="setZip('camp',this.value);const c=campById(this.value);if(c&&!UI.zip.nombre){UI.zip.nombre=c.nombre;renderModal();}"><option value="">Todas</option><option value="__ninguna" ${z.camp==="__ninguna"?"selected":""}>Sin campaña</option>${(S.campanas||[]).map(c=>`<option value="${esc(c.id)}" ${z.camp===c.id?"selected":""}>${esc(c.id)} · ${esc(c.nombre)}</option>`).join("")}</select></label>
    <label class="f">Aeronave (número de serie)${sel("sn",[["","Todas"],["__ninguna","Sin aeronave (banco)"],...(S.aeronaves||[]).map(a=>[a.sn,`${a.sn} · ${a.modelo||""}`])])}</label>
    <label class="f">Entorno${sel("ent",[["","Todos"],...ents.map(x=>[x,x])])}</label>
    <label class="f">Tipo de actividad${sel("tipo",[["","Todos"],...tipos.map(x=>[x,TIPO_ACT[x]])])}</label>
    <label class="f">Desde<input type="date" class="inp" value="${esc(z.desde)}" onchange="setZip('desde',this.value)"></label>
    <label class="f">Hasta<input type="date" class="inp" value="${esc(z.hasta)}" onchange="setZip('hasta',this.value)"></label>
  </div>
  <div class="toolbar" style="flex-wrap:wrap">${chk("ultima","Solo la última ejecución de cada actividad")}</div>
  <div class="toolbar" style="flex-wrap:wrap"><b style="font-size:13px">Incluir:</b>${chk("pdf","Informes PDF")}${chk("docx","Informes Word")}${chk("xlsx","Excel de resultados")}${chk("json","Paquetes de verificación")}</div>
  <div class="note h-${E.length?"azul":"gris"}"><b>${pl(E.length,"ejecución","ejecuciones")}</b> de ${new Set(E.map(e=>e.ensayo)).size} actividades${nPdf>300?` · ${nPdf} documentos: puede tardar unos minutos`:""}.</div>
  ${E.length?`<div class="panel list" style="max-height:220px;overflow:auto">${E.slice(0,60).map(e=>{const t=C.TT[e.ensayo]; return `<div class="row" style="cursor:default"><span class="rowname"><span class="mono" style="font-weight:600">${esc(e.id)}</span><span>${esc(t.id)} · ${esc(e.fecha||"")}${e.aeronave?" · "+esc(e.aeronave):""}</span></span>${tchip(execState(t,e))}</div>`;}).join("")}${E.length>60?`<div class="p muted">…y ${E.length-60} más</div>`:""}</div>`:""}
  <div class="toolbar" style="margin-top:10px"><button class="btn primary" ${!E.length||busy?"disabled":""} onclick="buildZip()">${busy?esc(busy):"Generar ZIP"}</button></div>`;}
export async function buildZip(){
  const z=UI.zip, E=zipExecs(); if(!E.length||UI.zipBusy) return;
  const prog=m=>{UI.zipBusy=m; renderModal();};
  try{prog("Cargando generadores…"); const Z=await ensureZip(); const J=z.pdf?await ensurePdf():null; const X=z.xlsx?await ensureXlsx():null;
    const zip=new Z(), man=[], idx=[["Ejecución","Actividad","Nombre","Campaña","Fecha","Aeronave","Entorno","Resultado","Validez","Cerrada","Huella SHA-256","Ficheros"]];
    const add=async(path,data)=>{const bytes=data instanceof Blob?new Uint8Array(await data.arrayBuffer()):typeof data==="string"?new TextEncoder().encode(data):new Uint8Array(data);
      zip.file(path,bytes); man.push({fichero:path,bytes:bytes.length,sha256:sha256Bytes(bytes)});};
    let i=0;
    for(const e of E){ i++; if(i%3===1) prog(`Generando ${i} de ${E.length}…`); await new Promise(r=>setTimeout(r,0));
      const t=C.TT[e.ensayo], d=reportOf(t,e), files=[];
      if(z.pdf){const f=`Informes PDF/${d.codigo}.pdf`; await add(f,docToPdf(J,d)); files.push(f);}
      if(z.docx){const f=`Informes Word/${d.codigo}.docx`; await add(f,await docToDocx(d,Z)); files.push(f);}
      if(z.json){const f=`Verificacion/Paquete-${t.id}-${e.id}.json`; await add(f,JSON.stringify(packageOf(t,e),null,1)); files.push(f);}
      const [v]=validityInfo(e); idx.push([e.id,t.id,t.nombre,campName(e.campana),e.fecha||"",e.aeronave||"",t.entorno||"",TEST_ST[execState(t,e)].lbl,{OK:"Válida",INVAL:"No válida",PEND:"Pendiente"}[v]||v,isClosed(t,e)?"Sí":"No",d.huella,files.join(" | ")]);
    }
    prog("Añadiendo índice, configuración y resultados…");
    if(X) await add("Resultados.xlsx",resultsWorkbook(X,E));
    const sns=[...new Set(E.map(e=>e.aeronave).filter(Boolean))];
    for(const sn of sns){const a=(S.aeronaves||[]).find(x=>x.sn===sn); if(a) await add(`Configuracion/${sn.replace(/[^A-Za-z0-9._-]+/g,"_")}.csv`,toCSV(["Elemento","Nombre","P/N","S/N","Versión"],(a.config||[]).map(c=>[c.ss,C.SS[c.ss]?C.SS[c.ss].nombre:"",c.pn,c.ns,c.ver])));}
    await add("indice.csv",toCSV(idx[0],idx.slice(1)));
    const cz=campById(z.camp); const filtro={campaña:cz?`${cz.id} · ${cz.nombre}`:z.camp==="__ninguna"?"sin campaña":"todas",nombre:z.nombre||null,aeronave:z.sn==="__ninguna"?"sin aeronave":(z.sn||"todas"),entorno:z.ent||"todos",tipo:z.tipo?TIPO_ACT[z.tipo]:"todos",desde:z.desde||null,hasta:z.hasta||null,soloUltima:!!z.ultima};
    const leeme=[`Paquete de evidencias · ${S.proyecto.nombre}`,`Generado: ${fdt(new Date().toISOString())}`,"",
      ...(cz?[`Campaña: ${cz.id} · ${cz.nombre}`,...(cz.objetivo?[`Objetivo: ${cz.objetivo}`]:[]),""]:[]),"Filtro:",...Object.entries(filtro).map(([k,v])=>`  ${k}: ${v===null?"—":v}`),"",`Ejecuciones: ${E.length}`,"",
      "Contenido:","  indice.csv              Una fila por ejecución con su resultado, validez, cierre y huella.",
      ...(z.pdf?["  Informes PDF/           Informe de cada ejecución con portada, índice y hoja de firmas."]:[]),
      ...(z.docx?["  Informes Word/          El mismo informe en Word editable."]:[]),
      ...(z.json?["  Verificacion/           Paquetes para comprobar las firmas electrónicas en la pestaña Firmantes."]:[]),
      ...(X?["  Resultados.xlsx         Matriz, requisitos, actividades, ejecuciones, medidas y firmas."]:[]),
      ...(sns.length?["  Configuracion/          Configuración registrada de cada aeronave."]:[]),
      "  manifiesto.json         SHA-256 y tamaño de cada fichero para comprobar la integridad del paquete.",""].join("\r\n");
    await add("LEEME.txt",leeme);
    zip.file("manifiesto.json",JSON.stringify({formato:"vv-evidencias-1",generado:new Date().toISOString(),proyecto:{id:S.id,nombre:S.proyecto.nombre},filtro,ejecuciones:E.map(e=>e.id),ficheros:man},null,1));
    prog("Comprimiendo…"); const blob=await zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:6}});
    const tag=[cz&&!z.nombre?cz.id:"",z.nombre,z.sn&&z.sn!=="__ninguna"?z.sn:"",z.ent].filter(Boolean).join("-").replace(/[^A-Za-z0-9]+/g,"_")||"completo";
    UI.zipBusy=null; renderModal();
    if(await saveFile(`Evidencias-${projSlug()}-${tag}-${fileStamp()}.zip`,blob)) toast(`ZIP generado: ${pl(E.length,"ejecución","ejecuciones")}, ${man.length+1} ficheros.`);
  }catch(err){UI.zipBusy=null; renderModal(); toast(err.message||"No se pudo generar el ZIP.");}
}
export function openZip(pre){UI.zip=Object.assign({},UI.zip,{camp:"",sn:"",ent:"",tipo:"",desde:"",hasta:"",nombre:""},pre||{}); openModal("paquete");}
