from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":900}); ctx.add_init_script(path="/home/claude/app/tests/mock_plataforma.js")
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    # datos antiguos (sin esquema) guardados en el navegador antes de conectar
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(900)
    pg.evaluate("uploadDemo()"); pg.wait_for_timeout(1500)
    pid=pg.evaluate("S.id")
    # simular documento de proyecto antiguo: quitar esquema y un campo nuevo directamente en la base de datos
    pg.evaluate(f"(()=>{{const k='proyectos/{pid}'; const d=JSON.parse(JSON.stringify(window.__store.get(k))); delete d.schema; delete d.params.cualificada; window.__emitExternal(k,d);}})()"); pg.wait_for_timeout(300)
    pg.evaluate("switchProject(0)"); pg.wait_for_timeout(1500)
    print("esquema tras cargar:", pg.evaluate("S.schema"), "params:", pg.evaluate("JSON.stringify(S.params)"), "bd:", pg.evaluate(f"JSON.stringify(window.__store.get('proyectos/{pid}').params)+' '+window.__store.get('proyectos/{pid}').schema"))
    keys=pg.evaluate(f"[...window.__store.keys()].filter(k=>k.startsWith('proyectos/{pid}/copias/'))"); print("docs de copia:", len(keys))
    pg.evaluate("go('datos')"); pg.evaluate("refreshBackups()"); pg.wait_for_timeout(500)
    print("copias:", pg.evaluate("(UI.copias||[]).map(c=>c.motivo+' '+c.partes)"))
    pg.evaluate("S.requisitos[0].texto='CAMBIADO'; persist()"); pg.wait_for_timeout(800)
    cid=pg.evaluate("UI.copias[0].id"); pg.evaluate(f"restoreBackup('{cid}')"); pg.wait_for_timeout(1500)
    print("restaurado:", pg.evaluate("S.requisitos[0].texto"), "doc en BD:", pg.evaluate(f"window.__store.get('proyectos/{pid}/requisitos/N-01').texto"))
    print("errors:",errs); b.close()
