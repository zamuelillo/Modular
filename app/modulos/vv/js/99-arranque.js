"use strict";
/* ---------- Arranque ---------- */
document.addEventListener("keydown",e=>{if(e.key!=="Escape") return; if(UI.modal) closeModal(); else if(UI.wiz) wizClose(); else if(UI.doc) closeDoc(); else if(UI.sel) closeDrawer();});
function fromHash(){const h=(location.hash||"").slice(1); if(TABS.some(t=>t[0]===h)) UI.tab=h;}
window.addEventListener("hashchange",()=>{fromHash(); renderAll();});
if(migrate()<SCHEMA_VERSION) persist(); fromHash(); renderAll(); connectDB(); persInit();
