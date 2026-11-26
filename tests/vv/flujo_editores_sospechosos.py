from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg=b.new_page(viewport={"width":1280,"height":1000})
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(500)
    pg.evaluate("localStorage.clear(); DB={activo:0,proyectos:[demo()]}; S=DB.proyectos[0]; migrate(); renderAll()")
    for t in ["vista-v","salud","ensayos","requisitos","checklists","roles","proyecto","datos"]: pg.evaluate(f"go('{t}')")
    print("init sus:", pg.evaluate("S.ensayos.filter(t=>C.test[t.id].sus.length).map(t=>t.id)"), pg.evaluate("C.test['SYS-02'].st"))
    # edit requirement S-02 text without motivo
    pg.evaluate("select('req','S-02'); openReqEditor('S-02')")
    pg.evaluate("document.getElementById('fr-tx').value='Error de seguimiento ≤ 1,5 m (CEP95)'; saveReq()")
    print("errs:", pg.evaluate("UI.form&&UI.form.errs"))
    pg.evaluate("document.getElementById('fr-mo').value='Cliente endurece el requisito'; saveReq()")
    print("S-02 rev:", pg.evaluate("S.requisitos.find(r=>r.id==='S-02').rev"), "SYS-02:", pg.evaluate("C.test['SYS-02'].st"), pg.evaluate("C.test['SYS-02'].sus"))
    # accept
    e=pg.evaluate("lastExec('SYS-02').id"); pg.evaluate("select('test','SYS-02')")
    pg.evaluate(f"document.getElementById('acc-{e}').value='El margen medido (1,8 m) se reevalúa: ver nota'; acceptChange('SYS-02','{e}')")
    print("after accept:", pg.evaluate("C.test['SYS-02'].st"))
    # edit test criteria SYS-05
    pg.evaluate("openTestEditor('SYS-05'); fcrit(0,'acc','220'); fcrit(0,'obj','190')")
    pg.evaluate("document.getElementById('ft-mo').value='Nuevo umbral'; saveTest()")
    print("SYS-05:", pg.evaluate("C.test['SYS-05'].st"), pg.evaluate("C.test['SYS-05'].sus"))
    # bad thresholds
    pg.evaluate("openTestEditor('SYS-05'); fcrit(0,'lim','100'); saveTest()"); print("bad:",pg.evaluate("UI.form.errs"))
    # new req derived + new test
    pg.evaluate("deriveReq('S-03')"); print("derive preset:", pg.evaluate("UI.form.id+' '+UI.form.nivel+' '+UI.form.padre"))
    pg.evaluate("document.getElementById('fr-tx').value='Watchdog de enlace a 10 Hz'; saveReq()")
    rid=pg.evaluate("UI.sel.id"); print("new req:",rid, pg.evaluate(f"C.reqOwn['{rid}']"))
    pg.evaluate(f"openTestEditor(null,{{verifica:['{rid}']}})"); print("test preset:",pg.evaluate("UI.form.id+' '+UI.form.nivel+' '+UI.form.subsistemas"))
    pg.evaluate("document.getElementById('ft-no').value='Watchdog en HIL'; fset('entorno','HIL'); fcrit(0,'nombre','Frecuencia'); fcrit(0,'unidad','Hz'); fcrit(0,'dir','>='); fcrit(0,'obj','10'); fcrit(0,'acc','9'); fcrit(0,'lim','8'); saveTest()")
    print("new test:", pg.evaluate("UI.sel"), pg.evaluate(f"C.reqOwn['{rid}']"))
    # link existing test to a req -> suspect
    pg.evaluate("select('req','C-05'); document.getElementById('lk-C-05').value='SYS-04'; linkTest('C-05')")
    print("SYS-04 after link:", pg.evaluate("C.test['SYS-04'].st"), pg.evaluate("C.test['SYS-04'].sus"))
    pg.evaluate("UI.kpi='re'; closeDrawer()"); pg.wait_for_timeout(200)
    pg.screenshot(path="/tmp/v13a.png")
    pg.evaluate("select('test','SYS-04')"); pg.wait_for_timeout(300); pg.screenshot(path="/tmp/v13b.png")
    pg.evaluate("openReqEditor('S-02')"); pg.wait_for_timeout(300); pg.screenshot(path="/tmp/v13c.png")
    e2=pg.evaluate("lastExec('SYS-02').id"); pg.evaluate(f"genFinal('{e2}')"); pg.evaluate("docMD(UI.doc.d)")
    pg.evaluate("closeDoc(); go('datos')"); pg.evaluate("applyRT()"); print("rt:", pg.evaluate("document.getElementById('rt-msg').innerText"))
    print("errors:",errs); b.close()
