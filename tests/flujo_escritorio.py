"""Dos instancias de la app de escritorio sobre la misma carpeta compartida (simula SharePoint sincronizado).
Los comandos Rust de Tauri se sustituyen por funciones Python que trabajan sobre una carpeta real."""
import os, json, shutil, time, tempfile
from playwright.sync_api import sync_playwright
APP=os.environ.get("APP","/home/claude/app"); CHROME=os.environ.get("CHROME","/usr/bin/google-chrome")
ROOT=tempfile.mkdtemp(prefix="vertice-sp-")

def io(cmd,args):
    p=args.get("path")
    if cmd=="scan_dir":
        if not os.path.isdir(p): return []
        out=[]
        for n in os.listdir(p):
            f=os.path.join(p,n); st=os.stat(f); out.append({"n":n,"m":int(st.st_mtime_ns//1000000)*1000+st.st_size%1000,"d":os.path.isdir(f)})
        return out
    if cmd=="read_text":
        try: return open(p,encoding="utf-8").read()
        except FileNotFoundError: return None
    if cmd=="write_text":
        os.makedirs(os.path.dirname(p),exist_ok=True); t=os.path.join(os.path.dirname(p),"."+os.path.basename(p)+".tmp")
        open(t,"w",encoding="utf-8").write(args["text"]); os.replace(t,p); return None
    if cmd=="remove_file":
        try: os.remove(p)
        except FileNotFoundError: pass
        try: os.rmdir(os.path.dirname(p))
        except OSError: pass
        return None
    if cmd=="path_exists": return os.path.exists(p)
    raise Exception("comando desconocido "+cmd)

def instancia(b,who,root=None):
    ctx=b.new_context(viewport={"width":1280,"height":900})
    ctx.expose_function("__deskio",lambda cmd,args: io(cmd,args))
    ctx.add_init_script("window.__autoConfirm=true; window.__DESK_IO=(c,a)=>window.__deskio(c,a); window.__TAURI__={core:{invoke:(c,a)=>window.__deskio(c,a)}};"
        +f"localStorage.setItem('vertice-escritorio',JSON.stringify({{root:{json.dumps(root or ROOT)},who:{json.dumps(who)},client:'pc{who[:3]}'}}));")
    pg=ctx.new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e))); pg.on("console",lambda m: m.type=="error" and errs.append(m.text))
    pg.goto(f"file://{APP}/index.html"); pg.wait_for_timeout(1200); pg.evaluate("DESK.pollMs=400"); return pg,errs

def idle(pg): pg.wait_for_function("!SYNC.busy && !SYNC.q.size && !SYNC.timer", timeout=30000)

with sync_playwright() as p:
    b=p.chromium.launch(executable_path=CHROME)
    A,ea=instancia(b,"Ana")
    print("A modo:", A.evaluate("[SYNC.mode, DESK.on, DESK.who, !!SYNC.empty]"), "| estado:", A.inner_text("#syncst"))
    A.evaluate("uploadDemo()"); A.wait_for_timeout(1500); idle(A)
    files=sum(len(f) for _,_,f in os.walk(os.path.join(ROOT,"vertice")))
    print("ficheros en la carpeta tras cargar el ejemplo:", files)
    B,eb=instancia(b,"Bruno"); B.wait_for_function("S.id!=='__loading' && !SYNC.loading", timeout=30000)
    print("B ve el proyecto:", B.evaluate("[S.proyecto.nombre, S.requisitos.length, S.ensayos.length]"), "== A:", A.evaluate("[S.proyecto.nombre, S.requisitos.length, S.ensayos.length]"))
    # cambio de A visible en B
    rid=A.evaluate("S.requisitos[0].id")
    A.evaluate("S.requisitos[0].texto='Cambio de Ana'; markDirty(); persist()"); idle(A)
    B.wait_for_function(f"S.requisitos.find(r=>r.id==={json.dumps(rid)}).texto==='Cambio de Ana'", timeout=10000)
    print("B recibe el cambio de A: sí")
    # alta y baja
    B.evaluate("const r=JSON.parse(JSON.stringify(S.requisitos[1])); r.id='SYS-99'; r.texto='Nuevo de Bruno'; S.requisitos.push(r); markDirty(); persist()"); idle(B)
    A.wait_for_function("S.requisitos.some(r=>r.id==='SYS-99')", timeout=10000); print("A recibe el alta de B: sí")
    A.evaluate("S.requisitos=S.requisitos.filter(r=>r.id!=='SYS-99'); markDirty(); persist()"); idle(A)
    B.wait_for_function("!S.requisitos.some(r=>r.id==='SYS-99')", timeout=10000); print("B recibe la baja de A: sí")
    # conflicto: B deja de leer, A cambia, B cambia lo mismo sin haber visto lo de A
    B.evaluate("DESK.pollMs=600000"); B.wait_for_timeout(900)
    A.evaluate("S.requisitos[0].texto='Ana, segunda vez'; markDirty(); persist()"); idle(A)
    B.evaluate("S.requisitos[0].texto='Bruno sin ver lo de Ana'; markDirty(); persist()"); idle(B)
    fp=os.path.join(ROOT,"vertice","proyectos",A.evaluate("encId(S.id)"),"requisitos",rid.replace(":","~3a")+".json")
    print("fichero tras el conflicto:", json.load(open(fp))["d"]["texto"], "| conflictos en B:", B.evaluate("DESK.conflicts.length"), "| estado B:", B.inner_text("#syncst"))
    print("copias en conflictos/:", len(os.listdir(os.path.join(ROOT,"vertice","conflictos"))))
    B.evaluate("DESK.pollMs=400; DESK.db.pollNow()"); B.wait_for_function(f"S.requisitos.find(r=>r.id==={json.dumps(rid)}).texto==='Ana, segunda vez'", timeout=10000)
    print("B adopta la versión vigente (de Ana): sí")
    B.evaluate("openModal('sync')"); B.wait_for_timeout(200); print("panel:", B.locator("#desk-panel").inner_text()[:200].replace("\n"," | "))
    B.evaluate("deskApplyMine(DESK.conflicts[0].id)"); B.wait_for_timeout(500); idle(B)
    A.wait_for_function(f"S.requisitos.find(r=>r.id==={json.dumps(rid)}).texto==='Bruno sin ver lo de Ana'", timeout=10000)
    print("Bruno aplica su versión y A la recibe: sí | conflictos:", B.evaluate("DESK.conflicts.length"), "| fichero:", json.load(open(fp))["d"]["texto"])
    # copia en conflicto de OneDrive
    shutil.copy(fp, fp.replace(".json","-PORTATIL-ANA.json")); A.evaluate("DESK.db.pollNow()"); A.wait_for_timeout(300)
    print("copias de OneDrive detectadas:", A.evaluate("DESK.copies.length"), "| requisitos sin duplicar:", A.evaluate("S.requisitos.length"))
    # usuario que elige la carpeta "vertice" de dentro (nivel equivocado): se corrige sola
    C,ec=instancia(b,"Carmen",os.path.join(ROOT,"vertice")); C.wait_for_function("DB.proyectos.length>0", timeout=15000)
    print("C eligió .../vertice → usa:", os.path.basename(C.evaluate("DESK.root")), "| ve el proyecto:", C.evaluate("S.proyecto.nombre"))
    C.evaluate("openModal('sync'); deskDiag()"); C.wait_for_timeout(500); d=json.loads(C.input_value("#dk-diag")); print("diagnóstico:", d["datos"].endswith("/vertice"), len(d["ficherosProyectos"]), d["lecturaDePrueba"][:30])
    # carpeta sin permiso de lectura: el error se ve (antes se ignoraba)
    C.evaluate("window.__DESK_IO_OLD=window.__DESK_IO; window.__DESK_IO=(c,a)=>c==='scan_dir'?Promise.reject('Operation not permitted (os error 1)'):window.__DESK_IO_OLD(c,a); 0"); C.evaluate("DESK.db.pollNow()"); C.wait_for_timeout(300)
    print("sin permiso → estado:", C.inner_text("#syncst"), "|", C.evaluate("DESK.err")[:60])
    C.evaluate("window.__DESK_IO=window.__DESK_IO_OLD; DESK.db.pollNow()"); C.wait_for_timeout(300); print("recuperado:", C.inner_text("#syncst"), "| errores C:", ec)
    print("errores A:", ea, "| errores B:", eb)
    b.close()
shutil.rmtree(ROOT)
