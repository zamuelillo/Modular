from playwright.sync_api import sync_playwright
import base64
L="/tmp/npmjs/node_modules/"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":1000}); ctx.add_init_script(path="/home/claude/app/tests/mock_plataforma.js")
    for pat,f in [("**/jspdf.umd.min.js","jspdf/dist/jspdf.umd.min.js"),("**/jspdf.plugin.autotable.min.js","jspdf-autotable/dist/jspdf.plugin.autotable.min.js"),("**/xlsx.full.min.js","xlsx/dist/xlsx.full.min.js"),("**/jszip.min.js","jszip/dist/jszip.min.js")]:
        ctx.route(pat,(lambda path:(lambda r:r.fulfill(path=path,content_type="text/javascript")))(L+f))
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(800)
    pg.evaluate("uploadDemo()"); pg.wait_for_timeout(1500)
    for n,pw in [("M. Castillo","frase-chief-123"),("N. Ferrer","frase-calidad-123")]:
        pg.evaluate("go('firmantes')"); pg.fill("#fa-n",n); pg.fill("#fa-p1",pw); pg.fill("#fa-p2",pw); pg.evaluate("createSigner()"); pg.wait_for_timeout(2500)
    print("firmantes:", pg.evaluate("S.firmantes.map(s=>s.nombre)"))
    fallo=pg.evaluate("S.ensayos.find(t=>C.test[t.id].st==='FALLO').id"); deg=pg.evaluate("S.ensayos.find(t=>C.test[t.id].st==='DEG').id"); print("FALLO:",fallo,"DEG:",deg)
    # NC bloqueante desde FALLO
    pg.evaluate(f"select('test','{fallo}')"); pg.wait_for_timeout(200)
    pg.evaluate(f"ncFromExec('{fallo}',C.test['{fallo}'].exec.id)"); pg.wait_for_timeout(300)
    nid=pg.evaluate("UI.sel.id"); print("nc:", nid, pg.evaluate(f"ncById('{nid}').nivel"), "|", pg.evaluate(f"ncById('{nid}').titulo"))
    pg.screenshot(path="/tmp/fasec/nc1.png")
    # concesión deshabilitada en bloqueante
    pg.evaluate(f"ncSet('{nid}','disposicion','concesion')"); print("conc en bloqueante:", pg.evaluate(f"ncById('{nid}').disposicion||'(rechazada)'"))
    # rebajar nivel exige firma
    pg.evaluate(f"ncSet('{nid}','nivel','degradante')"); pg.wait_for_timeout(200); print("form firma nivel:", pg.evaluate("!!document.getElementById('ncs-f')"))
    pg.fill("#ncs-m","Impacto acotado al modo manual"); pg.select_option("#ncs-f",label="M. Castillo"); pg.fill("#ncs-p","frase-chief-123"); pg.evaluate("ncDoSign()"); pg.wait_for_timeout(2500)
    print("nivel tras firma:", pg.evaluate(f"ncById('{nid}').nivel"), pg.evaluate(f"ncById('{nid}').firmas.length"))
    # aviso al abrir ejecución nueva sobre la misma actividad: subir a bloqueante de nuevo (libre)
    pg.evaluate(f"ncSet('{nid}','nivel','bloqueante')"); pg.evaluate(f"select('test','{fallo}'); UI.newExec='{fallo}'; renderAll()"); pg.wait_for_timeout(200)
    print("aviso nueva ejecución:", pg.evaluate("[...document.querySelectorAll('#drawerRoot .note.h-rojo')].map(x=>x.textContent).find(x=>x.startsWith('Aviso'))||'NO'")[:90])
    # degradante desde DEG con concesión cerrada por chief; Calidad no puede
    pg.evaluate(f"UI.newExec=null; ncFromExec('{deg}',C.test['{deg}'].exec.id)"); pg.wait_for_timeout(200); mid=pg.evaluate("UI.sel.id")
    reqs=pg.evaluate(f"ncById('{mid}').requisitos"); print("deg nc:", mid, reqs, [pg.evaluate(f"C.reqEff['{r}']") for r in reqs])
    pg.evaluate(f"ncSet('{mid}','causa','Holgura en el soporte'); ncSet('{mid}','disposicion','concesion')")
    pg.evaluate(f"ncAdvance('{mid}',1)"); print("sin justificación avanza a:", pg.evaluate(f"ncById('{mid}').estado"))
    pg.evaluate(f"ncAdvance('{mid}',1)"); print("paso 2:", pg.evaluate(f"ncById('{mid}').estado"))
    pg.evaluate(f"ncSet('{mid}','justificacion','Margen suficiente para la fase P2; se revisa en P3')")
    for i in range(3): pg.evaluate(f"ncAdvance('{mid}',1)")
    print("estado:", pg.evaluate(f"ncById('{mid}').estado"))
    pg.evaluate(f"ncOpenSign('{mid}','cerrar')"); pg.wait_for_timeout(200)
    print("firmantes ofrecidos:", pg.evaluate("[...document.querySelectorAll('#ncs-f option')].map(o=>o.textContent)"))
    pg.fill("#ncs-p","frase-chief-123"); pg.evaluate("ncDoSign()"); pg.wait_for_timeout(2500)
    print("cerrada:", pg.evaluate(f"ncById('{mid}').estado"), "restringe:", pg.evaluate(f"ncRestringe(ncById('{mid}'))"), "test:", pg.evaluate(f"C.test['{deg}'].st"))
    print("concesión en reqs:", [pg.evaluate(f"(C.reqConc['{r}']||[]).join()") for r in reqs], [pg.evaluate(f"C.reqEff['{r}']") for r in reqs])
    pg.screenshot(path="/tmp/fasec/nc2.png")
    # vista y KPI
    pg.evaluate("closeDrawer(); go('nc')"); pg.wait_for_timeout(200); print("filas abiertas:", pg.evaluate("document.querySelectorAll('#main .panel.list .row').length"))
    pg.evaluate("UI.kpi='nc'; renderAll()"); print("kpi:", pg.evaluate("document.querySelector('#kpipanel .kpihd b').textContent"))
    pg.screenshot(path="/tmp/fasec/nc3.png"); pg.evaluate("UI.kpi=null; renderAll()")
    pg.evaluate("go('requisitos')"); pg.wait_for_timeout(200); print("marcas en requisitos:", pg.evaluate("document.querySelectorAll('#main .sub.conc, #main .idchip').length>0"))
    pg.evaluate("exportNcCSV()"); pg.wait_for_timeout(300); print("csv:", pg.evaluate("window.__saved.at(-1).filename"), pg.evaluate("window.__saved.at(-1).text.split('\\n').length"))
    pg.evaluate(f"exportNcDoc('{mid}','pdf')"); pg.wait_for_timeout(2500); s=pg.evaluate("window.__saved.at(-1)"); open("/tmp/fasec/nc.pdf","wb").write(base64.b64decode(s["b64"])); print("pdf:", s["filename"])
    pg.evaluate("exportResultsXLSX()"); pg.wait_for_timeout(1500); s=pg.evaluate("window.__saved.at(-1)"); open("/tmp/fasec/res2.xlsx","wb").write(base64.b64decode(s["b64"]))
    # reabrir con firma: vuelve a restringir
    pg.evaluate(f"select('nc','{mid}'); ncOpenSign('{mid}','reabrir')"); pg.wait_for_timeout(200)
    pg.fill("#ncs-m","Nuevos datos de P3"); pg.select_option("#ncs-f",label="N. Ferrer"); pg.fill("#ncs-p","frase-calidad-123"); pg.evaluate("ncDoSign()"); pg.wait_for_timeout(2500)
    print("reabierta:", pg.evaluate(f"ncById('{mid}').estado"), pg.evaluate(f"ncRestringe(ncById('{mid}'))"), pg.evaluate(f"C.test['{deg}'].st"))
    for t in ["vista-v","salud","ensayos","requisitos","nc","matriz","proyecto","datos","auditoria"]: pg.evaluate(f"go('{t}')"); pg.wait_for_timeout(120)
    pg.wait_for_timeout(1500)
    print("en BD:", pg.evaluate("(async()=>{const s=await SYNC.db.collection(projBase(S)+'/ncs').get(); return s.docs.map(d=>d.id).join(',')})()"))
    print("errors:",errs); b.close()
