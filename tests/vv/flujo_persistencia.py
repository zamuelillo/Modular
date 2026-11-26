from playwright.sync_api import sync_playwright
import json
URL="http://127.0.0.1:8765/index.html"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome")
    ctx=b.new_context(viewport={"width":1280,"height":1000}); ctx.add_init_script("window.__autoConfirm=true;")
    ctx.add_init_script("""window.showDirectoryPicker=async()=>{const r=await navigator.storage.getDirectory(); r.queryPermission=async()=>'granted'; r.requestPermission=async()=>'granted'; return r;};""")
    pg=ctx.new_page(); errs=[]; pg.on("crash",lambda: print("CRASH")); pg.on("dialog",lambda d:(print("DIALOG",d.type),d.accept())); pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
    pg.goto(URL); pg.wait_for_timeout(1500)
    print("modo:", pg.evaluate("SYNC.mode"), "idb:", pg.evaluate("PERS.idbOk"))
    pg.evaluate("S.proyecto.nombre='Persistido IDB'; persist()"); pg.wait_for_timeout(700)
    # simular pérdida de localStorage: debe recuperar desde IndexedDB
    pg.evaluate("localStorage.removeItem(SKEY2)"); pg.reload(); pg.wait_for_timeout(1500)
    print("tras recarga sin localStorage:", pg.evaluate("S.proyecto.nombre"))
    # carpeta vinculada (OPFS como carpeta simulada)
    pg.evaluate("go('datos')"); pg.wait_for_timeout(150)
    pg.evaluate("dirLink()"); pg.wait_for_timeout(800)
    print("carpeta:", pg.evaluate("[PERS.dirPerm, !!PERS.dirAt, PERS.dirErr]"))
    pg.evaluate("S.proyecto.nombre='Guardado en carpeta'; persist()"); pg.wait_for_timeout(2000)
    disk=pg.evaluate("(async()=>{const r=await navigator.storage.getDirectory(); const f=await (await r.getFileHandle('vertice-datos.json')).getFile(); const c=await r.getDirectoryHandle('copias'); const names=[]; for await (const k of c.keys()) names.push(k); return [JSON.parse(await f.text()).proyectos[0].proyecto.nombre, names];})()")
    print("fichero en carpeta:", disk)
    # carpeta más reciente que el navegador → ofrece cargar
    pg.evaluate("""(async()=>{const r=await navigator.storage.getDirectory(); const fh=await r.getFileHandle('vertice-datos.json'); const d=JSON.parse(await (await fh.getFile()).text()); d.guardado='2099-01-01T00:00:00Z'; d.proyectos[0].proyecto.nombre='Desde carpeta'; const w=await fh.createWritable(); await w.write(JSON.stringify(d)); await w.close();})()""")
    # (en Chrome headless, recargar con un handle OPFS guardado en IndexedDB tumba el renderizador; se prueba dirOffer directamente)
    pg.evaluate("dirOffer()"); pg.wait_for_timeout(800)
    print("carpeta más reciente → cargada:", pg.evaluate("S.proyecto.nombre"))
    pg.evaluate("idbDel('carpeta')"); pg.wait_for_timeout(200)
    # guardar/cargar manual
    with pg.expect_download() as dl: pg.evaluate("diskSave()")
    d=dl.value; txt=open(d.path(),encoding="utf-8").read()
    print("descarga del navegador (sin plataforma):", d.suggested_filename[:20], len(json.loads(txt)["proyectos"]))
    with pg.expect_download() as dl2: pg.evaluate("templateChkCSV()")
    print("plantilla sin plataforma:", dl2.value.suggested_filename)
    pg.evaluate("go('datos')"); pg.wait_for_timeout(100); print("panel:", pg.locator("#pers-panel").inner_text()[:160].replace("\n"," | "))
    print("errors:", errs); b.close()
