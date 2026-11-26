from playwright.sync_api import sync_playwright
import time
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":900}); ctx.add_init_script(path="/home/claude/app/tests/mock_plataforma.js")
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(800)
    print("mode:",pg.evaluate("SYNC.mode"), "empty:",pg.evaluate("SYNC.empty"), pg.evaluate("document.getElementById('syncst').textContent"))
    pg.screenshot(path="/tmp/v14a.png")
    pg.evaluate("uploadDemo()"); pg.wait_for_timeout(1500)
    print("docs:",pg.evaluate("window.__store.size"), "proj:",pg.evaluate("S.proyecto.nombre"), pg.evaluate("S.requisitos.length+'/'+S.ensayos.length+'/'+S.ejecuciones.length"), pg.evaluate("SYNC.loading"), pg.evaluate("document.getElementById('syncst').textContent"))
    print("U-04 st:", pg.evaluate("C.test['U-04'].st"))
    w0=pg.evaluate("window.__writes")
    # edit requirement via editor
    pg.evaluate("openReqEditor('C-07')"); pg.evaluate("document.getElementById('fr-tx').value='Masa estructural ≤ 3,0 kg'; saveReq()"); pg.wait_for_timeout(800)
    print("writes for edit:", pg.evaluate("window.__writes")-w0, pg.evaluate("JSON.parse(JSON.stringify(window.__store.get('proyectos/'+S.id+'/requisitos/C-07'))).texto"))
    # external change by another user
    pid=pg.evaluate("S.id")
    pg.evaluate(f"(()=>{{const k='proyectos/{pid}/requisitos/N-03'; const d=JSON.parse(JSON.stringify(window.__store.get(k))); d.texto='Vídeo en directo (editado por otro)'; window.__emitExternal(k,d);}})()"); pg.wait_for_timeout(300)
    print("external:", pg.evaluate("S.requisitos.find(r=>r.id==='N-03').texto"), "order ok:", pg.evaluate("S.requisitos.map(r=>r.id).join(',')")[:60])
    w1=pg.evaluate("window.__writes"); pg.evaluate("persist()"); pg.wait_for_timeout(600); print("no-op persist writes:", pg.evaluate("window.__writes")-w1)
    # external delete
    pg.evaluate(f"window.__emitExternal('proyectos/{pid}/ensayos/VAL-02',null)"); pg.wait_for_timeout(300); print("after ext delete:", pg.evaluate("S.ensayos.some(t=>t.id==='VAL-02')"))
    # local delete test -> doc deleted
    pg.evaluate("openTestEditor('VAL-01'); delTest(); delTest()"); pg.wait_for_timeout(800); print("local delete:", pg.evaluate(f"window.__store.has('proyectos/{pid}/ensayos/VAL-01')"))
    # wizard new project in db mode
    pg.evaluate("wizOpen('dup')"); 
    for k in range(1,8): pg.evaluate(f"wizGo({k})")
    pg.evaluate("wizCreate()"); pg.wait_for_timeout(1500)
    print("projects:", pg.evaluate("DB.proyectos.map(p=>p.proyecto.nombre+':'+(p.requisitos||[]).length)"), pg.evaluate("S.proyecto.nombre"), pg.evaluate("S.requisitos.length"))
    pg.evaluate("switchProject(DB.proyectos.findIndex(p=>p.proyecto.nombre==='UAV-X1'))"); pg.wait_for_timeout(800)
    print("switched back:", pg.evaluate("S.proyecto.nombre+' '+S.requisitos.length+' '+S.ejecuciones.length"), pg.evaluate("SYNC.loading"))
    # reload page: data persists in mock store? (mock store resets on reload) skip
    pg.screenshot(path="/tmp/v14b.png")
    print("errors:",errs); b.close()
