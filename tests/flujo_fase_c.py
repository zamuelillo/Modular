from playwright.sync_api import sync_playwright
import base64, json, os, zipfile, io, hashlib, subprocess
OUT="/tmp/fasec"; os.makedirs(OUT,exist_ok=True)
L="/tmp/npmjs/node_modules/"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":1000}); ctx.add_init_script(path="/home/claude/app/tests/mock_plataforma.js")
    for pat,f in [("**/jspdf.umd.min.js","jspdf/dist/jspdf.umd.min.js"),("**/jspdf.plugin.autotable.min.js","jspdf-autotable/dist/jspdf.plugin.autotable.min.js"),("**/xlsx.full.min.js","xlsx/dist/xlsx.full.min.js"),("**/jszip.min.js","jszip/dist/jszip.min.js")]:
        ctx.route(pat,(lambda path:(lambda r:r.fulfill(path=path,content_type="text/javascript")))(L+f))
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
    pg.goto("file:///home/claude/app/index.html"); pg.wait_for_timeout(800)
    pg.evaluate("uploadDemo()"); pg.wait_for_timeout(1500)
    def save(name):
        s=pg.evaluate("window.__saved[window.__saved.length-1]"); data=base64.b64decode(s["b64"]) if s.get("b64") else s["text"].encode()
        open(f"{OUT}/{name}","wb").write(data); return s["filename"],data
    e=pg.evaluate("lastExec('SYS-05').id")
    pg.evaluate(f"exportPDF('{e}')"); pg.wait_for_timeout(2500); fn,d=save("informe.pdf"); print("pdf",fn,len(d))
    pg.evaluate(f"exportWord('{e}')"); pg.wait_for_timeout(1500); fn,d=save("informe.docx"); print("docx",fn,len(d))
    an=pg.evaluate("lastExec('AN-01')&&lastExec('AN-01').id")
    if an: pg.evaluate(f"exportPDF('{an}')"); pg.wait_for_timeout(1500); save("analisis.pdf")
    pg.evaluate("exportResultsXLSX()"); pg.wait_for_timeout(1500); fn,d=save("resultados.xlsx"); print("xlsx",fn,len(d))
    # declaración (sin portada) sigue funcionando
    pg.evaluate("go('datos')"); pg.wait_for_timeout(300)
    pg.evaluate("openZip()"); pg.wait_for_timeout(300)
    print("zip dialog:", pg.evaluate("document.querySelector('#modalRoot .note').textContent"))
    pg.screenshot(path=f"{OUT}/zipdlg.png")
    sn=pg.evaluate("S.aeronaves[0].sn"); pg.evaluate(f"setZip('sn','{sn}')"); print("con SN", sn, pg.evaluate("zipExecs().length"))
    pg.evaluate("setZip('sn','')"); n=pg.evaluate("zipExecs().length")
    pg.evaluate("buildZip()")
    for i in range(120):
        pg.wait_for_timeout(500)
        if pg.evaluate("!UI.zipBusy"): break
    fn,d=save("evidencias.zip"); print("zip",fn,len(d),"ejecuciones",n)
    z=zipfile.ZipFile(io.BytesIO(d)); man=json.loads(z.read("manifiesto.json"))
    bad=[f["fichero"] for f in man["ficheros"] if hashlib.sha256(z.read(f["fichero"])).hexdigest()!=f["sha256"]]
    print("ficheros:",len(z.namelist()),"hash mal:",bad); print(sorted(set(x.split('/')[0] for x in z.namelist())))
    pg.evaluate("closeModal()"); pg.evaluate("go('proyecto')"); pg.wait_for_timeout(300)
    print("errors:",errs)
    b.close()
