from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":1000}); ctx.add_init_script(path="/home/claude/app/tests/mock_plataforma.js")
    ctx.add_init_script("window.__forceLocal=true")
    ctx.route("**/xlsx.full.min.js",lambda r:r.fulfill(path="/tmp/npmjs/node_modules/xlsx/dist/xlsx.full.min.js",content_type="text/javascript"))
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(900)
    pg.evaluate("uploadDemo()"); pg.wait_for_timeout(1500)
    # Nueva actividad de análisis desde un requisito con método A
    pg.evaluate("select('req','C-07')"); pg.evaluate("openTestEditor(null,{verifica:['C-07']})")
    print("preset:", pg.evaluate("UI.form.tipo+' '+UI.form.id+' '+UI.form.entorno"))
    pg.evaluate("ftipo('inspeccion')"); print("tipo:", pg.evaluate("UI.form.tipo+' '+UI.form.id+' '+UI.form.entorno+' crit:'+UI.form.conCrit"))
    pg.fill("#ft-no","Pesaje del fuselaje"); pg.evaluate("saveTest()"); pg.wait_for_timeout(300)
    tid=pg.evaluate("UI.sel&&UI.sel.id"); print("creada:", tid, pg.evaluate(f"C.reqCov['C-07']"), pg.evaluate("C.reqOwn['C-07']"))
    # Ejecución con veredicto
    pg.evaluate(f"UI.newExec='{tid}'; renderAll()"); pg.evaluate(f"saveExec('{tid}')"); e=pg.evaluate(f"lastExec('{tid}').id")
    pg.evaluate(f"markPhase('{e}','pre')"); pg.select_option(f"#vd-{e}","observaciones"); pg.fill(f"#vc-{e}","Masa 3,15 kg"); pg.evaluate(f"saveVerdict('{e}')")
    pg.evaluate(f"markPhase('{e}','dur'); markPhase('{e}','post')")
    pg.evaluate(f"exById('{e}').checklist.filter(i=>i.sub).forEach(i=>i.sub.forEach((x,n)=>cycleSub('{e}',i.id,n)))")
    print("veredicto:", pg.evaluate(f"C.test['{tid}'].st"), pg.evaluate("C.reqOwn['C-07']"), pg.evaluate(f"validityInfo(exById('{e}'))[1]"))
    pg.evaluate(f"genFinal('{e}')"); print("doc:", pg.evaluate("UI.doc.d.secciones.filter(s=>s.part).map(s=>s.part).join(' | ')")[:200]); pg.evaluate("closeDoc(); closeDrawer()")
    # Filtros y V
    pg.evaluate("go('vista-v'); setF('ss','GNC')"); print("V filtrada:", pg.evaluate("document.querySelectorAll('svg.v .vn').length"))
    pg.evaluate("clearF(); select('req','S-02'); UI.focus=true; renderAll()"); print("foco:", pg.evaluate("document.querySelectorAll('svg.v .vn').length"))
    pg.evaluate("UI.focus=false; closeDrawer()")
    # Matriz y exportaciones
    pg.evaluate("go('matriz')"); pg.click("td.cell >> nth=0"); print("detalle filas:", pg.evaluate("document.querySelectorAll('.mxrow').length"))
    pg.evaluate("exportMatrixCSV()"); pg.wait_for_timeout(300); pg.evaluate("exportMatrixXLSX()"); pg.wait_for_timeout(1500)
    print("descargas:", pg.evaluate("window.__saved.map(s=>s.filename+':'+s.size)"))
    pg.screenshot(path="/tmp/vb_matriz.png")
    # Búsqueda global
    pg.keyboard.press("Control+k"); pg.keyboard.type("lazo"); pg.wait_for_timeout(100); pg.keyboard.press("Enter"); pg.wait_for_timeout(200)
    print("búsqueda abre:", pg.evaluate("UI.sel&&UI.sel.id"))
    pg.evaluate("closeDrawer()")
    # Escala
    pg.evaluate("go('datos'); createSynthetic()"); pg.wait_for_timeout(1000)
    for t in ["vista-v","ensayos","requisitos","matriz"]:
        ms=pg.evaluate(f"(()=>{{const t0=performance.now(); go('{t}'); return Math.round(performance.now()-t0);}})()"); print("escala",t,ms,"ms")
    pg.evaluate("go('vista-v')"); pg.screenshot(path="/tmp/vb_v.png")
    print("errors:",errs); b.close()
