//! Vértice de escritorio: la interfaz es la misma app web; aquí solo están las operaciones de fichero
//! sobre la carpeta compartida (biblioteca de SharePoint sincronizada con OneDrive).
use base64::Engine;
use std::fs;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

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
fn write_text(path: String, text: String) -> Result<(), String> {
    write_atomic(&path, text.as_bytes())
}

#[tauri::command]
fn write_b64(path: String, data: String) -> Result<(), String> {
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data.as_bytes())
        .map_err(|e| e.to_string())?;
    write_atomic(&path, &bytes)
}

/// Adjunto de V&V: copia el fichero elegido a la carpeta del proyecto y devuelve su huella SHA-256 y su tamaño.
#[derive(serde::Serialize)]
struct Adjunto { sha256: String, bytes: u64 }
#[tauri::command]
fn adjuntar(de: String, destino: String) -> Result<Adjunto, String> {
    use sha2::{Digest, Sha256};
    let datos = fs::read(&de).map_err(|e| format!("{}: {}", de, e))?;
    if let Some(dir) = Path::new(&destino).parent() { fs::create_dir_all(dir).map_err(|e| format!("{}: {}", dir.display(), e))?; }
    write_atomic(&destino, &datos)?;
    let h = Sha256::digest(&datos);
    Ok(Adjunto { sha256: h.iter().map(|b| format!("{:02x}", b)).collect(), bytes: datos.len() as u64 })
}

/// Borra el fichero y, si su carpeta queda vacía, también la carpeta.
#[tauri::command]
fn remove_file(path: String) -> Result<(), String> {
    match fs::remove_file(&path) {
        Ok(_) => {}
        Err(e) if e.kind() == ErrorKind::NotFound => {}
        Err(e) => return Err(format!("{}: {}", path, e)),
    }
    if let Some(dir) = Path::new(&path).parent() {
        let _ = fs::remove_dir(dir);
    }
    Ok(())
}

// ---------------------------------------------------------------- perfil Requisitos
// Operaciones sobre la carpeta de red del gestor de requisitos (crate `almacen`): bloqueo exclusivo,
// publicación condicionada a la revisión, copias e identidad de la sesión de Windows.
mod requisitos {
    use almacen as a;
    use tauri::Manager;

    #[tauri::command]
    pub fn identidad() -> a::Identidad { a::identidad() }
    #[tauri::command]
    pub fn listar(dir: String) -> a::Res<Vec<a::Entrada>> { a::listar(&dir) }
    #[tauri::command]
    pub fn leer(path: String) -> a::Res<Option<a::Lectura>> { a::leer(&path) }
    #[tauri::command]
    pub fn escribir(path: String, texto: String) -> a::Res<()> { a::escribir_atomico(&path, texto.as_bytes()) }
    #[tauri::command]
    pub fn copiar(de: String, destino: String) -> a::Res<()> { a::copiar(&de, &destino) }
    #[tauri::command]
    pub fn hora_servidor(dir: String) -> a::Res<u64> { a::hora_servidor(&dir) }
    #[tauri::command]
    pub fn bloquear(dir: String, nombre: String, cuenta: String, equipo: String, ttl: u64, intentos: u32, espera: u64) -> a::Res<a::EstadoBloqueo> {
        a::bloquear(&dir, &nombre, &cuenta, &equipo, ttl, intentos, espera)
    }
    #[tauri::command]
    pub fn renovar(dir: String, nombre: String, token: String) -> a::Res<bool> { a::renovar(&dir, &nombre, &token) }
    #[tauri::command]
    pub fn liberar(dir: String, nombre: String, token: String) -> a::Res<bool> { a::liberar(&dir, &nombre, &token) }
    #[tauri::command]
    pub fn titular(dir: String, nombre: String) -> a::Res<Option<(a::Bloqueo, u64)>> { a::titular(&dir, &nombre) }
    #[tauri::command]
    pub fn publicar(dir: String, fichero: String, bloqueo: String, token: String, esperada: Option<u64>, texto: String, copias: usize) -> a::Res<a::Publicacion> {
        a::publicar(&dir, &fichero, &bloqueo, &token, esperada, &texto, copias)
    }
    #[tauri::command]
    pub fn borrar_prueba(dir: String) -> a::Res<()> { a::borrar_prueba(&dir) }
    /// Carpeta de datos local del usuario (copia local y cambios pendientes del gestor de requisitos).
    #[tauri::command]
    pub fn dir_local(app: tauri::AppHandle) -> a::Res<String> {
        let p = app.path().app_local_data_dir().map_err(|e| e.to_string())?.join("requisitos");
        std::fs::create_dir_all(&p).map_err(|e| e.to_string())?;
        Ok(p.to_string_lossy().into_owned())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            write_text, write_b64, remove_file, adjuntar,
            requisitos::identidad, requisitos::listar, requisitos::leer, requisitos::escribir, requisitos::copiar,
            requisitos::hora_servidor, requisitos::bloquear, requisitos::renovar, requisitos::liberar,
            requisitos::titular, requisitos::publicar, requisitos::dir_local, requisitos::borrar_prueba
        ])
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar Vértice");
}
