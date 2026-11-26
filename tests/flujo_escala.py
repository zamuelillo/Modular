from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg=b.new_page(viewport={"width":1280,"height":900}); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.add_init_script("window.__autoConfirm=true"); pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(600)
    pg.evaluate("localStorage.clear(); DB={activo:0,proyectos:[demo()]}; S=DB.proyectos[0]; migrate(); renderAll()")
    pg.evaluate("go('datos'); createSynthetic()"); pg.wait_for_timeout(500)
    print("proyecto:", pg.evaluate("S.proyecto.nombre+' '+S.requisitos.length"))
    for t in ["vista-v","salud","ensayos","requisitos","datos"]:
        ms=pg.evaluate(f"(()=>{{const t0=performance.now(); go('{t}'); return Math.round(performance.now()-t0);}})()"); print(t, ms,"ms")
    ms=pg.evaluate("(()=>{const t0=performance.now(); select('req',S.requisitos[500].id); return Math.round(performance.now()-t0);})()"); print("ficha requisito", ms,"ms")
    pg.evaluate("closeDrawer(); go('proyecto'); deleteProject(); deleteProject()"); pg.wait_for_timeout(300)
    print("tras eliminar:", pg.evaluate("DB.proyectos.map(p=>p.proyecto.nombre)"), pg.evaluate("JSON.parse(localStorage.getItem('vv-copias')||'[]').map(c=>c.motivo)"))
    pg.evaluate("go('datos')"); pg.evaluate("refreshBackups()"); pg.wait_for_timeout(300); print("copias listadas:", pg.evaluate("(UI.copias||[]).length"))
    print("errors:",errs); b.close()
