from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":1000}); ctx.add_init_script(path="/home/claude/app/tests/mock_plataforma.js")
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(800)
    pg.evaluate("uploadDemo()"); pg.wait_for_timeout(1500)
    pg.evaluate("go('datos')"); pg.wait_for_timeout(150)
    pg.evaluate("templateChkCSV(); exportConfigJSON(); templateResultsCSV()"); pg.wait_for_timeout(300)
    print("plantillas:", pg.evaluate("window.__saved.slice(-3).map(s=>s.filename)"))
    pg.evaluate("go('parametros')"); pg.wait_for_timeout(150)
    print("pestaña:", pg.locator("h2").all_inner_texts()[:4])
    # renombrar subsistema propaga referencias
    old=pg.evaluate("S.subsistemas.find(s=>S.requisitos.some(r=>r.ss===s.id)).id")
    n0=pg.evaluate(f"S.requisitos.filter(r=>r.ss==='{old}').length")
    pg.evaluate(f"setSs(S.subsistemas.findIndex(s=>s.id==='{old}'),'id','{old}-X')"); pg.wait_for_timeout(300)
    print("renombrado:", old, n0, "->", pg.evaluate(f"S.requisitos.filter(r=>r.ss==='{old}-X').length"), "restos:", pg.evaluate(f"S.requisitos.filter(r=>r.ss==='{old}').length"))
    # quitar en uso bloqueado
    pg.evaluate(f"delSs(S.subsistemas.findIndex(s=>s.id==='{old}-X'))"); pg.wait_for_timeout(150)
    print("sigue:", pg.evaluate(f"S.subsistemas.some(s=>s.id==='{old}-X')"))
    # impacto y aviso con diálogo real
    pg.evaluate("window.__autoConfirm=false")
    im=pg.evaluate("stateImpact(P=>{P.params.critRojo='Baja'})"); print("impacto critRojo=Baja:", im)
    nb=pg.evaluate("listBackups?listBackups().length:0") if pg.evaluate("typeof listBackups==='function'") else None
    pg.evaluate("void setCritRojo('Baja')"); pg.wait_for_timeout(200)
    vis=pg.locator(".cfbox").is_visible(); print("aviso visible:", vis, pg.locator(".cfbox").inner_text()[:140].replace("\n"," ") if vis else "")
    if vis: pg.click("#cf-cancel"); pg.wait_for_timeout(200)
    print("cancelado, critRojo:", pg.evaluate("S.params.critRojo"))
    pg.evaluate("window.__autoConfirm=true")
    # checklist CSV
    pg.fill("#chk-in","entorno;fase;id;texto;obligatorio;subpuntos;documento\nBanco;pre;b1;Alimentación;si;A | B;\nBanco;post;b2;Criterios;no;;crit\nBanco;xx;b3;Mal;si;;")
    pg.evaluate("chkPreview()"); pg.wait_for_timeout(200); print("error fase:", "desconocida" in pg.inner_text("#modal") if pg.locator("#modal").count() else pg.content().count("desconocida"))
    pg.evaluate("closeModal()")
    env=pg.evaluate("Object.keys(S.plantillas)[0]")
    pg.fill("#chk-in",f"entorno;fase;id;texto;obligatorio;subpuntos;documento\n{env};pre;b1;Alimentación;si;A | B;\n{env};post;b2;Criterios;no;;crit\nNuevoEnv;dur;z1;Registro;si;;")
    pg.evaluate("chkPreview()"); pg.wait_for_timeout(200); pg.evaluate("chkApply()"); pg.wait_for_timeout(200)
    print("plantilla", env, pg.evaluate(f"S.plantillas['{env}'].map(i=>i.id+':'+i.fase+':'+(i.sub||[]).length)"), "nuevo:", pg.evaluate("!!S.plantillas.NuevoEnv"))
    exp=pg.evaluate("exportChkCSV(), window.__saved.at(-1).text"); print("roundtrip:", pg.evaluate("t=>analyzeChk(t).errs.length", exp))
    # config JSON: reimport idéntica
    cfg=pg.evaluate("JSON.stringify(configOf(S))"); print("validar cfg:", pg.evaluate("t=>validateConfig(JSON.parse(t))", cfg))
    print("cfg sin rol fijo:", pg.evaluate("t=>{const c=JSON.parse(t); c.roles=c.roles.filter(r=>r.id!=='claves'); return validateConfig(c)}", cfg))
    # tablas CSV
    print("roles parse:", pg.evaluate("(()=>{const e=[]; TBL.roles.parse([['chief','Chief','A'],['cal','Cal','']],m=>e.push(m)); return e})()"))
    # niveles
    lv=pg.evaluate("S.niveles[0].req"); pg.evaluate(f"setLevel(0,'req','{lv}Z')"); pg.wait_for_timeout(300)
    print("nivel renombrado:", pg.evaluate(f"S.requisitos.filter(r=>r.nivel==='{lv}').length"), pg.evaluate(f"S.requisitos.filter(r=>r.nivel==='{lv}Z').length"))
    pg.evaluate("go('checklists')"); pg.wait_for_timeout(100)
    print("errors:", errs); b.close()
