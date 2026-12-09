//! Ámbito de la app de escritorio: qué rutas pueden tocar las órdenes de fichero.
//!
//! La interfaz es una página web; si alguna vez se colara código en ella, no debe poder leer ni escribir
//! fuera de lo que el usuario eligió. Por eso cada orden comprueba aquí la ruta:
//!
//! - **Carpetas autorizadas** (proyecto, almacén de requisitos, datos locales): las que el usuario elige en
//!   un diálogo nativo o confirma en uno. Se guardan en un fichero de la app que la interfaz no alcanza.
//!   Cubren también la copia previa de un proyecto reemplazado (`<carpeta>-copia-<fecha>`, junto a ella).
//! - **Ficheros sueltos**: los elegidos en un diálogo de guardar o de adjuntar; solo durante la sesión.
//!
//! La comprobación es léxica: ruta absoluta y sin `..`. No se autorizan la raíz de un disco ni la carpeta
//! personal entera.
use serde::{Deserialize, Serialize};
use std::path::{Component, Path, PathBuf};

use crate::Res;

#[derive(Default, Serialize, Deserialize)]
pub struct Ambito {
    #[serde(default)]
    carpetas: Vec<PathBuf>,
    #[serde(skip)]
    ficheros: Vec<PathBuf>,
}

const SIN_ACCESO: &str = "SIN_ACCESO";
const SUFIJO_COPIA: &str = "-copia-";

/// Ruta absoluta, sin `.` ni `..`, en forma normalizada.
pub fn normalizar(p: &str) -> Res<PathBuf> {
    if p.is_empty() || p.contains('\0') { return Err(format!("{}: ruta vacía o no válida", SIN_ACCESO)); }
    let ruta = Path::new(p);
    if !ruta.is_absolute() { return Err(format!("{}: {} no es una ruta completa", SIN_ACCESO, p)); }
    let mut out = PathBuf::new();
    for c in ruta.components() {
        match c {
            Component::ParentDir => return Err(format!("{}: {} sale de su carpeta (..)", SIN_ACCESO, p)),
            Component::CurDir => {}
            otro => out.push(otro.as_os_str()),
        }
    }
    Ok(out)
}

fn clave(c: &std::ffi::OsStr) -> String {
    let s = c.to_string_lossy();
    if cfg!(any(windows, target_os = "macos")) { s.to_lowercase() } else { s.into_owned() }
}
fn partes(p: &Path) -> Vec<String> { p.components().map(|c| clave(c.as_os_str())).collect() }
fn dentro(p: &[String], raiz: &[String]) -> bool { p.len() >= raiz.len() && p[..raiz.len()] == *raiz }
fn es_copia_de(p: &[String], raiz: &[String]) -> bool {
    let n = raiz.len();
    if n < 2 || p.len() < n || p[..n - 1] != raiz[..n - 1] { return false; }
    match p[n - 1].strip_prefix(&format!("{}{}", raiz[n - 1], SUFIJO_COPIA)) {
        Some(f) => !f.is_empty() && f.chars().all(|c| c.is_ascii_digit()),
        None => false,
    }
}

fn demasiado_amplia(p: &Path) -> bool {
    if p.parent().is_none() { return true; }
    let casa = std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" });
    match casa { Some(h) => normalizar(&h.to_string_lossy()).map(|h| partes(&h) == partes(p)).unwrap_or(false), None => false }
}

impl Ambito {
    pub fn cargar(fichero: &Path) -> Ambito {
        std::fs::read_to_string(fichero).ok().and_then(|t| serde_json::from_str::<Ambito>(&t).ok())
            .map(|mut a| { a.carpetas.retain(|c| c.is_absolute()); a }).unwrap_or_default()
    }
    pub fn guardar(&self, fichero: &Path) -> Res<()> {
        let t = serde_json::to_string_pretty(self).map_err(|e| e.to_string())?;
        crate::escribir_atomico(&fichero.to_string_lossy(), t.as_bytes())
    }
    /// Añade una carpeta (elegida o confirmada por el usuario). Devuelve si es nueva.
    pub fn autorizar(&mut self, carpeta: &str) -> Res<bool> {
        let p = normalizar(carpeta)?;
        if demasiado_amplia(&p) { return Err(format!("{}: no se puede dar acceso a {} entera; elige la carpeta del proyecto", SIN_ACCESO, p.display())); }
        if self.cubre_carpeta(&p) { return Ok(false); }
        self.carpetas.push(p);
        Ok(true)
    }
    /// Un fichero suelto elegido en un diálogo (guardar, adjuntar): solo esa ruta y solo esta sesión.
    pub fn permitir_fichero(&mut self, fichero: &str) -> Res<()> {
        let p = normalizar(fichero)?;
        if !self.ficheros.iter().any(|f| partes(f) == partes(&p)) { self.ficheros.push(p); }
        Ok(())
    }
    fn cubre_carpeta(&self, p: &Path) -> bool { let q = partes(p); self.carpetas.iter().any(|c| dentro(&q, &partes(c))) }
    /// ¿Está la carpeta ya autorizada (ella o una que la contiene)?
    pub fn autorizada(&self, carpeta: &str) -> bool { normalizar(carpeta).map(|p| self.cubre_carpeta(&p)).unwrap_or(false) }
    /// La ruta normalizada si se puede tocar; si no, un error que empieza por SIN_ACCESO.
    pub fn comprobar(&self, ruta: &str) -> Res<PathBuf> {
        let p = normalizar(ruta)?;
        let q = partes(&p);
        let ok = self.carpetas.iter().any(|c| { let r = partes(c); dentro(&q, &r) || es_copia_de(&q, &r) })
            || self.ficheros.iter().any(|f| partes(f) == q);
        if ok { Ok(p) } else { Err(format!("{}: Vértice no tiene acceso a {}. Abre el proyecto desde la pantalla inicial (Abrir proyecto…) para autorizar su carpeta.", SIN_ACCESO, ruta)) }
    }
}

/// Nombre de fichero sin carpetas: lo que se une a una carpeta ya comprobada.
pub fn nombre_simple(n: &str) -> Res<&str> {
    let malo = n.is_empty() || n == "." || n == ".." || n.chars().any(|c| matches!(c, '/' | '\\' | ':') || c.is_control());
    if malo { Err(format!("{}: nombre de fichero no válido: {:?}", SIN_ACCESO, n)) } else { Ok(n) }
}

const EJECUTABLES: &[&str] = &[
    "exe", "com", "bat", "cmd", "ps1", "psm1", "vbs", "vbe", "js", "jse", "wsf", "wsh", "msi", "msp", "scr", "pif", "cpl",
    "hta", "lnk", "reg", "jar", "app", "command", "sh", "bash", "zsh", "csh", "pkg", "dmg", "workflow", "scpt", "applescript",
    "terminal", "url", "webloc", "inf", "dll", "sys", "appref-ms", "gadget", "msc", "py", "pyw", "pl", "rb", "deb", "rpm", "run", "bin",
];

/// ¿Abrirlo con su programa lo ejecutaría? Por extensión y, en macOS y Linux, por el permiso de ejecución.
pub fn es_ejecutable(p: &Path) -> bool {
    let ext = p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    if EJECUTABLES.contains(&ext.as_str()) { return true; }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if let Ok(m) = std::fs::metadata(p) { if m.is_file() && m.permissions().mode() & 0o111 != 0 { return true; } }
    }
    false
}
