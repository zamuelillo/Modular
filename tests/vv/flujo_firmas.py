from playwright.sync_api import sync_playwright
import hashlib, json, base64
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":1000}); ctx.add_init_script(path="/home/claude/app/tests/mock_plataforma.js")
    ctx.route("**/jspdf.umd.min.js",lambda r:r.fulfill(path="/tmp/npmjs/node_modules/jspdf/dist/jspdf.umd.min.js",content_type="text/javascript"))
    ctx.route("**/jspdf.plugin.autotable.min.js",lambda r:r.fulfill(path="/tmp/npmjs/node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js",content_type="text/javascript"))
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(800)
    for s in ["","abc","a"*1000,"ñ≤→"]:
        js=pg.evaluate(f"sha256({json.dumps(s)})"); assert js==hashlib.sha256(s.encode()).hexdigest(), s
    print("sha ok")
    pg.evaluate("uploadDemo()"); pg.wait_for_timeout(1500)
    for t in ["firmantes","auditoria","roles","proyecto","datos","vista-v"]: pg.evaluate(f"go('{t}')")
    # create signers
    def mk(n,pw):
        pg.evaluate("go('firmantes')"); pg.fill("#fa-n",n); pg.fill("#fa-p1",pw); pg.fill("#fa-p2",pw); pg.evaluate("createSigner()"); pg.wait_for_timeout(2500)
    for n in ["M. Ortega","T. Benítez","M. Castillo","N. Ferrer","C. Navarro"]: mk(n,"frase-secreta-"+n[:2])
    print("firmantes:", pg.evaluate("S.firmantes.map(f=>f.nombre)"))
    # sign roles by chief
    pg.evaluate("go('roles')"); pg.select_option("#rs-f", pg.evaluate("S.firmantes.find(f=>f.nombre==='M. Castillo').id")); pg.fill("#rs-p","frase-secreta-M."); pg.evaluate("signRoles()"); pg.wait_for_timeout(2500)
    print("roles:", pg.evaluate("rolesState()"), pg.evaluate("document.getElementById('toast').textContent"), pg.evaluate("JSON.stringify(S.rolesFirma||null).slice(0,80)"))
    # SYS-05: assign signers, sign
    t="SYS-05"; e=pg.evaluate(f"lastExec('{t}').id")
    pg.evaluate(f"select('test','{t}')")
    print("need:",pg.evaluate(f"rolesNeeded(exById('{e}'))"), "validity:",pg.evaluate(f"validity(exById('{e}'))"))
    assign={"resp":"M. Ortega","ing":"M. Ortega","vv":"C. Navarro","rev":"T. Benítez","cal":"N. Ferrer"}
    for r,n in assign.items(): pg.evaluate(f"setFirmante('{e}','{r}','{n}')")
    print("issues:",pg.evaluate(f"firmaIssues(exById('{e}'))"))
    pw={"M. Ortega":"frase-secreta-M.","C. Navarro":"frase-secreta-C.","T. Benítez":"frase-secreta-T.","N. Ferrer":"frase-secreta-N."}
    for r in pg.evaluate(f"rolesNeeded(exById('{e}'))"):
        n=pg.evaluate(f"exById('{e}').firmantes['{r}']")
        pg.evaluate(f"openSign('{e}','{r}')"); pg.fill("#sg-p", "mala" if r=="resp" and not pg.evaluate("window.__badtried") else pw[n])
        pg.evaluate(f"doSign('{e}','{r}')"); pg.wait_for_timeout(1800)
        if r=="resp" and not pg.evaluate("window.__badtried"):
            print("bad pass err:", pg.evaluate("UI.signForm&&UI.signForm.err")); pg.evaluate("window.__badtried=true"); pg.fill("#sg-p",pw[n]); pg.evaluate(f"doSign('{e}','{r}')"); pg.wait_for_timeout(1800)
    pg.wait_for_timeout(500)
    print("closed:", pg.evaluate(f"isClosed(S.ensayos.find(x=>x.id==='{t}'),exById('{e}'))"), pg.evaluate(f"exById('{e}').firmas.map(f=>firmaState(S.ensayos.find(x=>x.id==='{t}'),exById('{e}'),f,execHash(S.ensayos.find(x=>x.id==='{t}'),exById('{e}')))[1])"))
    # locked mutation
    before=pg.evaluate(f"exById('{e}').checklist[0].estado"); pg.evaluate(f"cycleChk('{e}',exById('{e}').checklist[0].id)"); print("locked:", before==pg.evaluate(f"exById('{e}').checklist[0].estado"))
    # policy: require qualified for Vuelo + HIL
    pg.evaluate("setPol('entornos','HIL',true)"); pg.evaluate(f"select('test','{t}')"); pg.wait_for_timeout(300)
    print("qual:", pg.evaluate(f"qualState(S.ensayos.find(x=>x.id==='{t}'),exById('{e}'))"))
    pg.evaluate(f"exportPDF('{e}')"); pg.wait_for_timeout(1500); print("saved:", pg.evaluate("window.__saved.map(s=>s.filename+':'+s.size)"))
    pg.set_input_files(f"#qf-{e}", files=[{"name":"firmado.pdf","mimeType":"application/pdf","buffer":b"%PDF-1.4 test signed"}]); pg.wait_for_timeout(800)
    print("qual after:", pg.evaluate(f"qualState(S.ensayos.find(x=>x.id==='{t}'),exById('{e}'))"))
    pg.evaluate(f"exportPackage('{e}')"); pg.wait_for_timeout(500)
    pkg=pg.evaluate("window.__saved[window.__saved.length-1].text"); open("/tmp/pkg.json","w").write(pkg)
    pg.screenshot(path="/tmp/v15a.png")
    # reopen with calidad required
    pg.evaluate("S.params.reabrirRequiereCalidad=true; persist(); renderAll()")
    pg.evaluate("document.querySelector('#ro-m').closest('details').open=true"); pg.fill("#ro-m","Repetir medida con nuevo codificador"); pg.select_option("#ro-f", pg.evaluate("S.firmantes.find(f=>f.nombre==='M. Castillo').id")); pg.fill("#ro-p","frase-secreta-M."); pg.evaluate(f"doReopen('{e}')"); pg.wait_for_timeout(2000)
    print("pending:", pg.evaluate(f"!!exById('{e}').reaperturaPendiente"), "closed:", pg.evaluate(f"isClosed(S.ensayos.find(x=>x.id==='{t}'),exById('{e}'))"))
    pg.evaluate("document.querySelector('#ro-f').closest('details').open=true"); pg.select_option("#ro-f", pg.evaluate("S.firmantes.find(f=>f.nombre==='N. Ferrer').id")); pg.fill("#ro-p","frase-secreta-N."); pg.evaluate(f"doReopen('{e}')"); pg.wait_for_timeout(2000)
    print("reopened:", pg.evaluate(f"exById('{e}').reaperturas.length"), pg.evaluate(f"exById('{e}').firmas.length"), "closed:", pg.evaluate(f"isClosed(S.ensayos.find(x=>x.id==='{t}'),exById('{e}'))"))
    # verify package
    pg.evaluate("go('datos')"); pg.set_input_files("#vp-in",files=["/tmp/pkg.json"]); pg.wait_for_timeout(1000); print("verify:", pg.evaluate("document.getElementById('vp-msg').innerText")[:300])
    d=json.loads(pkg); d["contenido"]["ejecucion"]["valores"]["c1"]=1; open("/tmp/pkg2.json","w").write(json.dumps(d))
    pg.set_input_files("#vp-in",files=["/tmp/pkg2.json"]); pg.wait_for_timeout(1000); print("tampered:", pg.evaluate("document.getElementById('vp-msg').innerText")[:120])
    # accreditation flow
    pg.evaluate("go('firmantes')"); pg.evaluate("downloadDeclaration(S.firmantes[0].id)"); pg.wait_for_timeout(800)
    pg.set_input_files("#ud-0", files=[{"name":"decl.pdf","mimeType":"application/pdf","buffer":b"%PDF-1.4 decl"}]); pg.wait_for_timeout(600)
    pg.evaluate("document.querySelector('#va-f-0').closest('details').open=true"); pg.select_option("#va-f-0", pg.evaluate("S.firmantes[1].id")); pg.fill("#va-p-0","frase-secreta-T."); pg.evaluate("verifyAccreditation(S.firmantes[0].id,0)"); pg.wait_for_timeout(2000)
    print("acc:", pg.evaluate("accState(S.firmantes[0])"))
    # session key + audit
    pg.evaluate("go('auditoria')"); pg.select_option("#us-f", pg.evaluate("S.firmantes[2].id")); pg.fill("#us-p","frase-secreta-M."); pg.evaluate("unlockSession()"); pg.wait_for_timeout(1800)
    pg.evaluate("openReqEditor('C-07')"); pg.evaluate("document.getElementById('fr-tx').value='Masa ≤ 2,9 kg'; saveReq()"); pg.wait_for_timeout(1500)
    pg.evaluate("closeDrawer(); go('auditoria')"); pg.evaluate("verifyAudit()"); pg.wait_for_timeout(1500)
    print("audit:", pg.evaluate("SYNC.auditRes&&[SYNC.auditRes.total,SYNC.auditRes.validos,SYNC.auditRes.sinFirma,SYNC.auditRes.problemas.length]"))
    # tamper an event externally
    pid=pg.evaluate("S.id"); bk=pg.evaluate("Object.keys(SYNC.events)[0]")
    pg.evaluate(f"(()=>{{const k='proyectos/{pid}/eventos/{bk}'; const d=JSON.parse(JSON.stringify(window.__store.get(k))); d.eventos[0].doc='manipulado'; window.__emitExternal(k,d);}})()"); pg.wait_for_timeout(400)
    pg.evaluate("verifyAudit()"); pg.wait_for_timeout(1500); print("audit tampered:", pg.evaluate("SYNC.auditRes.problemas.slice(0,2)"))
    pg.screenshot(path="/tmp/v15b.png")
    pg.evaluate("go('firmantes')"); pg.wait_for_timeout(300); pg.screenshot(path="/tmp/v15c.png", full_page=True)
    # revocación por el Gestor de claves (N. Ferrer) de la clave de C. Navarro
    pg.evaluate("go('firmantes')"); pg.wait_for_timeout(200)
    ids=pg.evaluate("[S.firmantes.find(f=>f.nombre==='C. Navarro').id, S.firmantes.find(f=>f.nombre==='N. Ferrer').id]")
    k=pg.evaluate(f"(()=>{{const b=[...document.querySelectorAll('button')].find(x=>(x.getAttribute('onclick')||'').startsWith(\"revokeSigner('{ids[0]}'\")); return b?b.getAttribute('onclick').match(/,(\\d+)\\)/)[1]:null}})()")
    pg.evaluate(f"document.querySelectorAll('details').forEach(d=>d.open=true)")
    pg.select_option(f"#rv-f-{k}", ids[1]); pg.fill(f"#rv-p-{k}","frase-secreta-N."); pg.fill(f"#rv-m-{k}","Portátil extraviado")
    pg.evaluate(f"revokeSigner('{ids[0]}',{k})"); pg.wait_for_timeout(2500)
    print("revocada por Gestor de claves:", pg.evaluate(f"!!S.firmantes.find(f=>f.id==='{ids[0]}').revocada"), "| nombre propuesto:", pg.input_value("#fa-n"))
    print("errors:",errs); b.close()
