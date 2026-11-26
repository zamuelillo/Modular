from playwright.sync_api import sync_playwright
import base64, zipfile, io
L="/tmp/npmjs/node_modules/"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":1000}); ctx.add_init_script(path="/home/claude/app/tests/mock_plataforma.js")
    for pat,f in [("**/jspdf.umd.min.js","jspdf/dist/jspdf.umd.min.js"),("**/jspdf.plugin.autotable.min.js","jspdf-autotable/dist/jspdf.plugin.autotable.min.js"),("**/xlsx.full.min.js","xlsx/dist/xlsx.full.min.js"),("**/jszip.min.js","jszip/dist/jszip.min.js")]:
        ctx.route(pat,(lambda path:(lambda r:r.fulfill(path=path,content_type="text/javascript")))(L+f))
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(800)
    pg.evaluate("uploadDemo()"); pg.wait_for_timeout(1500)
    print("campañas:", pg.evaluate("S.campanas.map(c=>c.id+':'+campExecs(c.id).length)"), "schema", pg.evaluate("S.schema"))
    pg.evaluate("go('proyecto'); UI.campOpen['CAM-01']=true; renderAll()"); pg.wait_for_timeout(300)
    pg.locator("text=Campañas").first.scroll_into_view_if_needed(); pg.screenshot(path="/tmp/fasec/camp.png")
    # crear campaña
    pg.evaluate("UI.campEdit='new'; renderAll()"); pg.wait_for_timeout(200)
    pg.fill('#cf-new [data-f="nombre"]',"Campaña octubre banco"); pg.fill('#cf-new [data-f="desde"]',"2026-10-01"); pg.fill('#cf-new [data-f="hasta"]',"2026-10-31")
    pg.evaluate("saveCamp('new')"); pg.wait_for_timeout(200)
    print("nueva:", pg.evaluate("S.campanas.at(-1).id"), "candidatas:", pg.evaluate("campCandidates(campById('CAM-03')).length"))
    pg.evaluate("assignPeriod('CAM-03')"); print("asignadas:", pg.evaluate("campExecs('CAM-03').length"), pg.evaluate("document.getElementById('toast').textContent"))
    # ficha de ejecución
    e=pg.evaluate("lastExec('SYS-05').id"); pg.evaluate("select('test','SYS-05')"); pg.wait_for_timeout(300)
    print("select en ficha:", pg.evaluate(f"!!document.getElementById('cp-{e}')"), pg.evaluate(f"exById('{e}').campana"))
    h1=pg.evaluate(f"execHash(C.TT['SYS-05'],exById('{e}'))"); pg.evaluate(f"setCampana('{e}','CAM-03')"); h2=pg.evaluate(f"execHash(C.TT['SYS-05'],exById('{e}'))")
    print("hash igual tras cambiar campaña:", h1==h2)
    print("cabecera informe:", pg.evaluate(f"buildFinal(C.TT['SYS-05'],exById('{e}')).secciones[0].kv.find(r=>r[0]==='Campaña')"))
    pg.evaluate(f"setCampana('{e}','CAM-01')")
    # nueva ejecución propone campaña
    pg.evaluate("select('test','I-04'); UI.newExec='I-04'; renderAll()"); pg.wait_for_timeout(300)
    print("propuesta nueva ejecución:", pg.evaluate("document.getElementById('ne-camp')&&document.getElementById('ne-camp').value"))
    # cerrar campaña: no aparece en opciones de otras ejecuciones
    pg.evaluate("toggleCamp('CAM-03')"); print("opciones tras cerrar:", pg.evaluate("campOptions('').includes('CAM-03')"))
    pg.evaluate("toggleCamp('CAM-03')")
    # ZIP por campaña
    pg.evaluate("closeDrawer&&closeDrawer()") if pg.evaluate("typeof closeDrawer==='function'") else None
    pg.evaluate("openZip({camp:'CAM-02'}); UI.zip.pdf=false; UI.zip.docx=false; renderModal()"); pg.wait_for_timeout(200)
    print("zip CAM-02:", pg.evaluate("zipExecs().map(e=>e.id+'/'+e.ensayo)"), "nombre:", pg.evaluate("UI.zip.nombre||''"))
    pg.screenshot(path="/tmp/fasec/campzip.png")
    pg.evaluate("buildZip()")
    for i in range(60):
        pg.wait_for_timeout(300)
        if pg.evaluate("!UI.zipBusy"): break
    s=pg.evaluate("window.__saved.at(-1)"); print("zip:", s["filename"])
    z=zipfile.ZipFile(io.BytesIO(base64.b64decode(s["b64"])))
    print(z.read("indice.csv").decode("utf-8-sig").splitlines()[1][:80]); print(z.read("LEEME.txt").decode().splitlines()[3])
    # eliminar en dos pasos
    pg.evaluate("closeModal(); go('proyecto')"); pg.evaluate("delCamp('CAM-03')"); print("pendiente confirmar:", pg.evaluate("!!campById('CAM-03')"))
    pg.evaluate("delCamp('CAM-03')"); print("eliminada:", not pg.evaluate("!!campById('CAM-03')"), "huérfanas:", pg.evaluate("S.ejecuciones.filter(e=>e.campana==='CAM-03').length"))
    pg.wait_for_timeout(1500)
    print("en BD:", pg.evaluate("(async()=>{const d=await SYNC.db.doc(projBase(S)).get(); return (d.data().campanas||[]).map(c=>c.id).join(',')})()"))
    print("errors:",errs); b.close()
