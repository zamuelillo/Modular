from playwright.sync_api import sync_playwright
L="/tmp/npmjs/node_modules/"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":900}); ctx.add_init_script(path="/home/claude/app/tests/mock_plataforma.js")
    for pat,f in [("**/jspdf.umd.min.js","jspdf/dist/jspdf.umd.min.js"),("**/jspdf.plugin.autotable.min.js","jspdf-autotable/dist/jspdf.plugin.autotable.min.js"),("**/xlsx.full.min.js","xlsx/dist/xlsx.full.min.js"),("**/jszip.min.js","jszip/dist/jszip.min.js")]:
        ctx.route(pat,(lambda path:(lambda r:r.fulfill(path=path,content_type="text/javascript")))(L+f))
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(800)
    pg.evaluate("uploadDemo()"); pg.wait_for_timeout(1800)
    snap="(async()=>{const s=await SYNC.db.collection(projBase(S)+'/ejecuciones').get(); const n=await SYNC.db.collection(projBase(S)+'/ncs').get(); const r=await SYNC.db.collection(projBase(S)+'/requisitos').get(); return [s.docs.length,n.docs.length,r.docs.map(d=>d.data().estado||'').join(''),S.id]})()"
    before=pg.evaluate(snap); print("BD antes:",before)
    pg.evaluate("openModal('tutorial')"); pg.wait_for_timeout(200); print("itinerarios:", pg.evaluate("document.querySelectorAll('#modalRoot .row').length"))
    def run(it, actions):
        pg.evaluate(f"tutStart('{it}')"); pg.wait_for_timeout(300)
        n=pg.evaluate("TUT.it.pasos.length"); log=[]
        for i in range(n):
            a=actions.get(i)
            if a: pg.evaluate(a); pg.wait_for_timeout(a.count("await")*0+700)
            pg.wait_for_timeout(450)
            ok=pg.evaluate("tutDone(TUT.it.pasos[TUT.i])"); ring=pg.evaluate("!!document.querySelector('.tutring')"); hasSel=pg.evaluate("!!TUT.it.pasos[TUT.i].sel")
            log.append(f"{i+1}{'✓' if ok else '✗'}{'' if (ring or not hasSel) else '(sin aro)'}")
            if not ok: break
            pg.evaluate("tutNext(1)"); pg.wait_for_timeout(250)
        print(it, " ".join(log), "| activo:", pg.evaluate("TUT.on"), "| completado:", pg.evaluate(f"!!tutProg()['{it}']"))
    run("basico",{1:"UI.kpi='ver';renderAll()",3:"select('req','C-04')",5:"closeDrawer();go('salud')",6:"select('ss','GNC-AP')",7:"openSearch()"})
    pg.evaluate("UI.search&&closeSearch(); closeModal()")
    run("ejecutar",{0:"go('ensayos');select('test','U-06')",
        1:"UI.newExec='U-06';renderAll();document.querySelector('#drawerRoot .panel .btn.primary').click()",
        2:"markPhase(lastExec('U-06').id,'pre')",
        3:"(()=>{const e=lastExec('U-06'),t=C.TT['U-06']; t.criterios.forEach(c=>{const el=document.getElementById('m-'+e.id+'-'+c.id); if(el) el.value=String(c.obj);}); saveMeasures(e.id);})()",
        4:"markPhase(lastExec('U-06').id,'dur');TUT_ITIN.find(x=>x.id==='ejecutar').pasos[4].act[1]()",
        5:"genFinal(lastExec('U-06').id)",6:"closeDoc&&UI.doc&&closeDoc()"})
    pg.evaluate("closeModal()")
    run("nc",{0:"go('ensayos');select('test','U-04')",1:"ncFromExec('U-04',C.test['U-04'].exec.id)",3:"(()=>{const n=S.ncs.at(-1); ncSet(n.id,'causa','Bucle de control demasiado pesado'); ncSet(n.id,'disposicion','corregir');})()",4:"closeDrawer();go('requisitos')"})
    pg.evaluate("closeModal()")
    run("importar",{0:"go('datos')",1:"TUT_ITIN.find(x=>x.id==='importar').pasos[1].act[1]()",2:"importPreview()",3:"importApply()",4:"closeModal();go('requisitos');reqConfirmarRetirada(S.requisitos.find(esRevisar).id)"})
    pg.evaluate("closeModal()")
    run("exportar",{0:"go('matriz');exportResultsXLSX()",1:"go('ensayos');select('test','SYS-05');exportPDF(lastExec('SYS-05').id)",2:"closeDrawer();go('proyecto');openZip({camp:'CAM-01'})",3:"UI.zip.pdf=false;UI.zip.docx=false;buildZip()"})
    pg.screenshot(path="/tmp/fasec/tut.png")
    pg.evaluate("closeModal()"); pg.wait_for_timeout(1500)
    after=pg.evaluate(snap); print("BD después:",after, "| intacta:", before==after)
    print("proyecto real:", pg.evaluate("S.id!=='__tutorial'&&!S._tut"), "| copias en BD:", pg.evaluate("(async()=>{const s=await SYNC.db.collection(projBase(S)+'/copias').get(); return s.docs.length})()"))
    # pantalla durante tutorial para revisión visual
    pg.evaluate("tutStart('ejecutar')"); pg.wait_for_timeout(300); pg.evaluate("tutNext(1)") if False else None
    pg.evaluate("go('ensayos');select('test','U-06')"); pg.wait_for_timeout(600); pg.screenshot(path="/tmp/fasec/tut2.png"); pg.evaluate("tutExit(false)")
    print("errors:",errs); b.close()
