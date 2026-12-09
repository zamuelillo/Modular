//! Vértice de escritorio: la interfaz es la misma app web; aquí solo están las operaciones de fichero
//! sobre la carpeta compartida (biblioteca de SharePoint sincronizada con OneDrive).
//!
//! Cada orden comprueba su ruta contra el ámbito (crate `almacen`, módulo `ambito`): solo carpetas que el
//! usuario eligió o confirmó en un diálogo nativo y ficheros sueltos elegidos en uno. Los diálogos de elegir
//! y la orden de abrir con su programa viven aquí, no en la página, para que la página no pueda saltárselos.
use almacen::ambito::{self, Ambito};
use base64::Engine;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{Manager, State};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

/// Ámbito de la sesión y el fichero donde se guardan las carpetas autorizadas (fuera de toda carpeta autorizada).
pub struct Estado { ambito: Mutex<Ambito>, fichero: PathBuf }
impl Estado {
    fn ruta(&self, p: &str) -> Result<String, String> {
        let a = self.ambito.lock().map_err(|e| e.to_string())?;
        a.comprobar(p).map(|x| x.to_string_lossy().into_owned())
    }
    fn autorizar(&self, carpeta: &str) -> Result<(), String> {
        let mut a = self.ambito.lock().map_err(|e| e.to_string())?;
        if a.autorizar(carpeta)? { a.guardar(&self.fichero)?; }
        Ok(())
    }
    fn permitir(&self, fichero: &str) -> Result<(), String> { self.ambito.lock().map_err(|e| e.to_string())?.permitir_fichero(fichero) }
}

/// Escritura atómica: se escribe un temporal oculto en la misma carpeta y se renombra encima.
/// OneDrive puede bloquear un fichero un instante mientras lo sube: se reintenta.
fn write_atomic(path: &str, bytes: &[u8]) -> Result<(), String> {
    let dest = PathBuf::from(path);
    let dir = dest.parent().unwrap_or(Path::new(".")).to_path_buf();
    fs::create_dir_all(&dir).map_err(|e| format!("{}: {}", dir.display(), e))?;
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let name = dest.file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
    let tmp = dir.join(format!(".{}.{}-{}.tmp", name, std::process::id(), nanos));
    fs::write(&tmp, bytes).map_err(|e| format!("{}: {}", tmp.display(), e))?;
    let mut last = String::new();
    for intento in 0..6 {
        match fs::rename(&tmp, &dest) {
            Ok(_) => return Ok(()),
            Err(e) => {
                last = e.to_string();
                std::thread::sleep(Duration::from_millis(120 * (intento + 1)));
            }
        }
    }
    let _ = fs::remove_file(&tmp);
    Err(format!("{}: {}", path, last))
}

#[tauri::command]
fn write_text(st: State<Estado>, path: String, text: String) -> Result<(), String> {
    write_atomic(&st.ruta(&path)?, text.as_bytes())
}

#[tauri::command]
fn write_b64(st: State<Estado>, path: String, data: String) -> Result<(), String> {
    let path = st.ruta(&path)?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data.as_bytes())
        .map_err(|e| e.to_string())?;
    write_atomic(&path, &bytes)
}

/// Adjunto de V&V: copia el fichero elegido a la carpeta del proyecto y devuelve su huella SHA-256 y su tamaño.
#[derive(serde::Serialize)]
struct Adjunto { sha256: String, bytes: u64 }
#[tauri::command]
fn adjuntar(st: State<Estado>, de: String, destino: String) -> Result<Adjunto, String> {
    use sha2::{Digest, Sha256};
    let (de, destino) = (st.ruta(&de)?, st.ruta(&destino)?);
    let datos = fs::read(&de).map_err(|e| format!("{}: {}", de, e))?;
    if let Some(dir) = Path::new(&destino).parent() { fs::create_dir_all(dir).map_err(|e| format!("{}: {}", dir.display(), e))?; }
    write_atomic(&destino, &datos)?;
    let h = Sha256::digest(&datos);
    Ok(Adjunto { sha256: h.iter().map(|b| format!("{:02x}", b)).collect(), bytes: datos.len() as u64 })
}

/// Borra el fichero y, si su carpeta queda vacía, también la carpeta.
#[tauri::command]
fn remove_file(st: State<Estado>, path: String) -> Result<(), String> {
    let path = st.ruta(&path)?;
    match fs::remove_file(&path) {
        Ok(_) => {}
        Err(e) if e.kind() == ErrorKind::NotFound => {}
        Err(e) => return Err(format!("{}: {}", path, e)),
    }
    if let Some(dir) = Path::new(&path).parent() {
        if st.ruta(&dir.to_string_lossy()).is_ok() { let _ = fs::remove_dir(dir); }
    }
    Ok(())
}

// ---------------------------------------------------------------- perfil Requisitos
// Operaciones sobre la carpeta de red del gestor de requisitos (crate `almacen`): bloqueo exclusivo,
// publicación condicionada a la revisión, copias e identidad de la sesión de Windows.
mod requisitos {
    use super::Estado;
    use almacen as a;
    use almacen::ambito::nombre_simple as n;
    use tauri::{Manager, State};

    #[tauri::command]
    pub fn identidad() -> a::Identidad { a::identidad() }
    #[tauri::command]
    pub fn listar(st: State<Estado>, dir: String) -> a::Res<Vec<a::Entrada>> { a::listar(&st.ruta(&dir)?) }
    #[tauri::command]
    pub fn leer(st: State<Estado>, path: String) -> a::Res<Option<a::Lectura>> { a::leer(&st.ruta(&path)?) }
    #[tauri::command]
    pub fn escribir(st: State<Estado>, path: String, texto: String) -> a::Res<()> { a::escribir_atomico(&st.ruta(&path)?, texto.as_bytes()) }
    #[tauri::command]
    pub fn copiar(st: State<Estado>, de: String, destino: String) -> a::Res<()> { a::copiar(&st.ruta(&de)?, &st.ruta(&destino)?) }
    #[tauri::command]
    pub fn hora_servidor(st: State<Estado>, dir: String) -> a::Res<u64> { a::hora_servidor(&st.ruta(&dir)?) }
    #[tauri::command]
    pub fn bloquear(st: State<Estado>, dir: String, nombre: String, cuenta: String, equipo: String, ttl: u64, intentos: u32, espera: u64) -> a::Res<a::EstadoBloqueo> {
        a::bloquear(&st.ruta(&dir)?, n(&nombre)?, &cuenta, &equipo, ttl, intentos, espera)
    }
    #[tauri::command]
    pub fn renovar(st: State<Estado>, dir: String, nombre: String, token: String) -> a::Res<bool> { a::renovar(&st.ruta(&dir)?, n(&nombre)?, &token) }
    #[tauri::command]
    pub fn liberar(st: State<Estado>, dir: String, nombre: String, token: String) -> a::Res<bool> { a::liberar(&st.ruta(&dir)?, n(&nombre)?, &token) }
    #[tauri::command]
    pub fn titular(st: State<Estado>, dir: String, nombre: String) -> a::Res<Option<(a::Bloqueo, u64)>> { a::titular(&st.ruta(&dir)?, n(&nombre)?) }
    #[tauri::command]
    pub fn publicar(st: State<Estado>, dir: String, fichero: String, bloqueo: String, token: String, esperada: Option<u64>, texto: String, copias: usize) -> a::Res<a::Publicacion> {
        a::publicar(&st.ruta(&dir)?, n(&fichero)?, n(&bloqueo)?, &token, esperada, &texto, copias)
    }
    #[tauri::command]
    pub fn borrar_prueba(st: State<Estado>, dir: String) -> a::Res<()> { a::borrar_prueba(&st.ruta(&dir)?) }
    /// Carpeta de datos local del usuario (copia local y cambios pendientes del gestor de requisitos).
    #[tauri::command]
    pub fn dir_local(app: tauri::AppHandle) -> a::Res<String> {
        let p = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("requisitos");
        std::fs::create_dir_all(&p).map_err(|e| e.to_string())?;
        Ok(p.to_string_lossy().into_owned())
    }
}

// ---------------------------------------------------------------- diálogos y abrir con su programa
fn texto(p: tauri_plugin_dialog::FilePath) -> Result<String, String> {
    p.into_path().map(|x| x.to_string_lossy().into_owned()).map_err(|e| e.to_string())
}
/// Elegir una carpeta (proyecto, almacén, destino): queda autorizada.
#[tauri::command]
async fn elegir_carpeta(app: tauri::AppHandle, st: State<'_, Estado>, titulo: String) -> Result<Option<String>, String> {
    let Some(p) = app.dialog().file().set_title(titulo).blocking_pick_folder() else { return Ok(None) };
    let p = texto(p)?;
    st.autorizar(&p)?;
    Ok(Some(p))
}
/// Elegir dónde guardar un fichero: ese fichero queda permitido durante la sesión.
#[tauri::command]
async fn elegir_guardar(app: tauri::AppHandle, st: State<'_, Estado>, nombre: String, titulo: Option<String>) -> Result<Option<String>, String> {
    let d = app.dialog().file().set_file_name(nombre).set_title(titulo.unwrap_or_else(|| "Guardar".into()));
    let Some(p) = d.blocking_save_file() else { return Ok(None) };
    let p = texto(p)?;
    st.permitir(&p)?;
    Ok(Some(p))
}
/// Elegir ficheros para adjuntar: se pueden leer durante la sesión.
#[tauri::command]
async fn elegir_ficheros(app: tauri::AppHandle, st: State<'_, Estado>, titulo: String) -> Result<Option<Vec<String>>, String> {
    let Some(ps) = app.dialog().file().set_title(titulo).blocking_pick_files() else { return Ok(None) };
    let mut out = vec![];
    for p in ps { let p = texto(p)?; st.permitir(&p)?; out.push(p); }
    Ok(Some(out))
}
fn confirmar(app: &tauri::AppHandle, titulo: &str, texto: String, ok: &str) -> bool {
    app.dialog().message(texto).title(titulo).kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(ok.into(), "Cancelar".into())).blocking_show()
}
/// Carpeta escrita a mano o recordada de una versión anterior: si no está autorizada, se pregunta en un diálogo nativo.
#[tauri::command]
async fn autorizar_carpeta(app: tauri::AppHandle, st: State<'_, Estado>, carpeta: String) -> Result<bool, String> {
    let p = ambito::normalizar(&carpeta)?;
    if st.ambito.lock().map_err(|e| e.to_string())?.autorizada(&carpeta) { return Ok(true); }
    let si = confirmar(&app, "Acceso a una carpeta",
        format!("Vértice va a leer y escribir en esta carpeta:\n\n{}\n\nAcepta solo si es la carpeta del proyecto que quieres abrir.", p.display()), "Dar acceso");
    if si { st.autorizar(&carpeta)?; }
    Ok(si)
}
fn no_ejecutable(p: &Path) -> Result<(), String> {
    if ambito::es_ejecutable(p) { Err(format!("Por seguridad, Vértice no abre programas ni scripts: {}", p.display())) } else { Ok(()) }
}
/// Abrir con su programa un fichero de una carpeta autorizada (adjunto de V&V).
#[tauri::command]
async fn abrir_ruta(st: State<'_, Estado>, ruta: String) -> Result<(), String> {
    let p = PathBuf::from(st.ruta(&ruta)?);
    no_ejecutable(&p)?;
    tauri_plugin_opener::open_path(&p, None::<&str>).map_err(|e| e.to_string())
}
/// Abrir un enlace a un fichero fuera del proyecto (ruta de red o local): se confirma en un diálogo nativo.
#[tauri::command]
async fn abrir_enlace(app: tauri::AppHandle, ruta: String) -> Result<bool, String> {
    let p = ambito::normalizar(&ruta)?;
    no_ejecutable(&p)?;
    if !confirmar(&app, "Abrir el enlace", format!("El enlace apunta fuera de la carpeta del proyecto:\n\n{}\n\nÁbrelo solo si confías en su origen.", p.display()), "Abrir") { return Ok(false); }
    tauri_plugin_opener::open_path(&p, None::<&str>).map_err(|e| e.to_string())?;
    Ok(true)
}

/// Imprimir la ventana con el diálogo nativo (desde él, «Guardar como PDF»): la vista web de macOS ignora window.print().
#[tauri::command]
async fn imprimir(window: tauri::WebviewWindow) -> Result<(), String> {
    window.print().map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let base = app.path().app_local_data_dir()?;
            let fichero = base.join("ambito.json");
            let mut a = Ambito::cargar(&fichero);
            let _ = a.autorizar(&base.join("requisitos").to_string_lossy());
            app.manage(Estado { ambito: Mutex::new(a), fichero });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            write_text, write_b64, remove_file, adjuntar,
            requisitos::identidad, requisitos::listar, requisitos::leer, requisitos::escribir, requisitos::copiar,
            requisitos::hora_servidor, requisitos::bloquear, requisitos::renovar, requisitos::liberar,
            requisitos::titular, requisitos::publicar, requisitos::dir_local, requisitos::borrar_prueba,
            elegir_carpeta, elegir_guardar, elegir_ficheros, autorizar_carpeta, abrir_ruta, abrir_enlace, imprimir
        ])
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar Vértice");
}
