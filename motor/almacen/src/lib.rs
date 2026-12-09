//! Almacén del gestor de requisitos.
//!
//! La fuente oficial es **un único fichero JSON** en una carpeta de red. Para que dos equipos no lo
//! sobrescriban a la vez:
//!
//! 1. **Bloqueo**: se crea `<nombre>.lock` con `create_new` (en Windows, `CREATE_NEW`), operación que el
//!    servidor de ficheros resuelve de forma atómica: solo un equipo la consigue. El fichero guarda un
//!    token, la cuenta y el equipo. Un bloqueo se considera caducado cuando su fecha de modificación,
//!    medida con el **reloj del servidor** (no el del equipo), supera el TTL.
//! 2. **Publicación condicionada**: con el bloqueo, se comprueba que la revisión del JSON oficial es la
//!    esperada (si otro publicó antes, se rechaza: el cliente debe resolver), se guarda una copia en
//!    `historial/`, se escribe un temporal en la misma carpeta, se vuelve a comprobar bloqueo y revisión,
//!    se renombra encima y se relee para verificar.
//! 3. **Copias**: las últimas N revisiones y una por día, para restaurar.
//!
//! El navegador no puede garantizar nada de esto sobre una carpeta de red; por eso vive aquí, en la app
//! de escritorio. Aun así, la condición crítica debe comprobarse en la carpeta real con el binario
//! `prueba-concurrencia` (o la prueba técnica de la app) desde dos equipos a la vez.
pub mod ambito;

use serde::{Deserialize, Serialize};
use std::fs::{self, File, OpenOptions};
use std::io::{ErrorKind, Read, Write};
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

pub type Res<T> = Result<T, String>;

fn ms(t: SystemTime) -> u64 {
    t.duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}
pub fn ahora_ms() -> u64 {
    ms(SystemTime::now())
}
fn err<E: std::fmt::Display>(p: &Path, e: E) -> String {
    format!("{}: {}", p.display(), e)
}
/// Token razonablemente único sin dependencias: hora en nanosegundos, pid y un contador.
pub fn nuevo_token() -> String {
    use std::sync::atomic::{AtomicU64, Ordering};
    static N: AtomicU64 = AtomicU64::new(0);
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    format!("{:x}-{:x}-{:x}", nanos, std::process::id(), N.fetch_add(1, Ordering::Relaxed))
}

// ---------------------------------------------------------------- identidad

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Identidad {
    /// `DOMINIO\usuario` (Windows) o `usuario@equipo` (macOS / Linux)
    pub cuenta: String,
    pub usuario: String,
    pub dominio: String,
    pub equipo: String,
    /// cómo se obtuvo: "windows-sesion" (GetUserNameExW) o "entorno"
    pub fuente: String,
}

#[cfg(windows)]
fn cuenta_windows() -> Option<String> {
    use windows_sys::Win32::Security::Authentication::Identity::{GetUserNameExW, NameSamCompatible};
    let mut len: u32 = 0;
    unsafe {
        GetUserNameExW(NameSamCompatible, std::ptr::null_mut(), &mut len);
    }
    if len == 0 {
        return None;
    }
    let mut buf = vec![0u16; len as usize + 1];
    let ok = unsafe { GetUserNameExW(NameSamCompatible, buf.as_mut_ptr(), &mut len) };
    if ok == 0 {
        return None;
    }
    Some(String::from_utf16_lossy(&buf[..len as usize]))
}
#[cfg(not(windows))]
fn cuenta_windows() -> Option<String> {
    None
}

fn equipo() -> String {
    std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .ok()
        .or_else(|| fs::read_to_string("/etc/hostname").ok().map(|s| s.trim().to_string()))
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "equipo".into())
}

/// Identidad de la sesión. En Windows usa la cuenta con la que se inició sesión en el dominio
/// (`GetUserNameExW(NameSamCompatible)`), sin Entra ID. No es una firma digital: identifica la sesión.
pub fn identidad() -> Identidad {
    let eq = equipo();
    if let Some(c) = cuenta_windows() {
        let (d, u) = c.split_once('\\').map(|(a, b)| (a.to_string(), b.to_string())).unwrap_or((String::new(), c.clone()));
        return Identidad { cuenta: c, usuario: u, dominio: d, equipo: eq, fuente: "windows-sesion".into() };
    }
    let u = std::env::var("USERNAME").or_else(|_| std::env::var("USER")).unwrap_or_else(|_| "usuario".into());
    let d = std::env::var("USERDOMAIN").unwrap_or_default();
    let cuenta = if d.is_empty() { format!("{}@{}", u, eq) } else { format!("{}\\{}", d, u) };
    Identidad { cuenta, usuario: u, dominio: d, equipo: eq, fuente: "entorno".into() }
}

// ---------------------------------------------------------------- ficheros

#[derive(Serialize, Debug)]
pub struct Entrada {
    pub n: String,
    /// milisegundos de modificación (reloj del servidor)
    pub m: u64,
    pub t: u64,
    pub d: bool,
}
pub fn listar(dir: &str) -> Res<Vec<Entrada>> {
    let rd = match fs::read_dir(dir) {
        Ok(r) => r,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(vec![]),
        Err(e) => return Err(err(Path::new(dir), e)),
    };
    let mut v = Vec::new();
    for e in rd.flatten() {
        if let Ok(m) = e.metadata() {
            v.push(Entrada {
                n: e.file_name().to_string_lossy().into_owned(),
                m: m.modified().map(ms).unwrap_or(0),
                t: m.len(),
                d: m.is_dir(),
            });
        }
    }
    v.sort_by(|a, b| a.n.cmp(&b.n));
    Ok(v)
}

#[derive(Serialize, Debug, Clone)]
pub struct Lectura {
    pub texto: String,
    /// huella de cambio: modificación (ms) y tamaño
    pub m: u64,
    pub t: u64,
}
pub fn leer(path: &str) -> Res<Option<Lectura>> {
    let p = Path::new(path);
    let mut f = match File::open(p) {
        Ok(f) => f,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(err(p, e)),
    };
    let meta = f.metadata().map_err(|e| err(p, e))?;
    let mut s = String::new();
    f.read_to_string(&mut s).map_err(|e| err(p, e))?;
    Ok(Some(Lectura { texto: s, m: meta.modified().map(ms).unwrap_or(0), t: meta.len() }))
}

fn temporal_junto_a(dest: &Path) -> PathBuf {
    let dir = dest.parent().unwrap_or(Path::new("."));
    let name = dest.file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
    dir.join(format!(".{}.{}.tmp", name, nuevo_token()))
}
fn escribir_sincronizado(p: &Path, bytes: &[u8]) -> Res<()> {
    let mut f = File::create(p).map_err(|e| err(p, e))?;
    f.write_all(bytes).map_err(|e| err(p, e))?;
    f.sync_all().map_err(|e| err(p, e))
}
fn renombrar_con_reintentos(from: &Path, to: &Path) -> Res<()> {
    let mut last = String::new();
    for i in 0..8u64 {
        match fs::rename(from, to) {
            Ok(_) => return Ok(()),
            Err(e) => {
                last = e.to_string();
                std::thread::sleep(Duration::from_millis(80 * (i + 1)));
            }
        }
    }
    Err(err(to, last))
}
/// Escritura atómica: temporal en la misma carpeta, `fsync`, y renombrado encima (en Windows
/// `MoveFileExW` con reemplazo). Un lector ve el fichero anterior o el nuevo, nunca uno a medias.
pub fn escribir_atomico(path: &str, bytes: &[u8]) -> Res<()> {
    let dest = PathBuf::from(path);
    if let Some(d) = dest.parent() {
        fs::create_dir_all(d).map_err(|e| err(d, e))?;
    }
    let tmp = temporal_junto_a(&dest);
    escribir_sincronizado(&tmp, bytes)?;
    renombrar_con_reintentos(&tmp, &dest).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e
    })
}

/// Hora actual del servidor de ficheros: se crea un fichero temporal y se lee su fecha de modificación.
/// Sirve para decidir si un bloqueo ha caducado sin depender del reloj de cada equipo.
pub fn hora_servidor(dir: &str) -> Res<u64> {
    let d = Path::new(dir);
    fs::create_dir_all(d).map_err(|e| err(d, e))?;
    let p = d.join(format!(".hora-{}.tmp", nuevo_token()));
    escribir_sincronizado(&p, b"")?;
    let m = fs::metadata(&p).and_then(|m| m.modified()).map(ms).map_err(|e| err(&p, e));
    let _ = fs::remove_file(&p);
    m
}

// ---------------------------------------------------------------- bloqueo

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Bloqueo {
    pub token: String,
    pub cuenta: String,
    pub equipo: String,
    pub pid: u32,
    /// hora local del titular al obtenerlo (solo informativa)
    pub desde: u64,
}
#[derive(Serialize, Debug)]
pub struct EstadoBloqueo {
    pub obtenido: bool,
    pub token: Option<String>,
    pub titular: Option<Bloqueo>,
    /// edad del bloqueo existente según el reloj del servidor (ms)
    pub edad: Option<u64>,
    /// se rompió un bloqueo caducado para obtener este
    pub roto: Option<Bloqueo>,
    pub intentos: u32,
}

/// En Windows, mientras otro proceso borra el bloqueo (estado «pendiente de borrar»), crearlo devuelve
/// «Acceso denegado» (5) en lugar de «ya existe», y un fichero en uso puede dar «violación de uso
/// compartido» (32). Son estados transitorios: se reintenta como si estuviera ocupado.
fn transitorio(e: &std::io::Error) -> bool {
    e.kind() == ErrorKind::PermissionDenied || matches!(e.raw_os_error(), Some(5) | Some(32) | Some(33))
}

fn leer_bloqueo(p: &Path) -> Option<(Bloqueo, u64)> {
    let l = leer(&p.to_string_lossy()).ok()??;
    let b: Bloqueo = serde_json::from_str(&l.texto).ok()?;
    Some((b, l.m))
}

/// Intenta obtener el bloqueo `dir/nombre`. Si existe y su edad (reloj del servidor) supera `ttl_ms`,
/// se rompe: se renombra a `<nombre>.roto-…` (solo uno lo consigue), se comprueba que era el mismo
/// bloqueo caducado y se vuelve a intentar.
pub fn bloquear(dir: &str, nombre: &str, cuenta: &str, equipo: &str, ttl_ms: u64, intentos: u32, espera_ms: u64) -> Res<EstadoBloqueo> {
    let d = Path::new(dir);
    fs::create_dir_all(d).map_err(|e| err(d, e))?;
    let p = d.join(nombre);
    let mut roto = None;
    let mut ultimo: Option<(Bloqueo, u64)> = None;
    let (mut i, mut roturas) = (0u32, 0u32);
    while i < intentos.max(1) {
        let b = Bloqueo { token: nuevo_token(), cuenta: cuenta.into(), equipo: equipo.into(), pid: std::process::id(), desde: ahora_ms() };
        match OpenOptions::new().write(true).create_new(true).open(&p) {
            Ok(mut f) => {
                let txt = serde_json::to_vec(&b).map_err(|e| e.to_string())?;
                f.write_all(&txt).and_then(|_| f.sync_all()).map_err(|e| err(&p, e))?;
                drop(f);
                // Verificación: el contenido debe ser el nuestro (protege frente a servidores que no respeten CREATE_NEW).
                match leer_bloqueo(&p) {
                    Some((x, _)) if x.token == b.token => {
                        return Ok(EstadoBloqueo { obtenido: true, token: Some(b.token.clone()), titular: Some(b), edad: Some(0), roto, intentos: i + 1 })
                    }
                    _ => {}
                }
            }
            Err(e) if e.kind() == ErrorKind::AlreadyExists || transitorio(&e) => {}
            Err(e) => return Err(err(&p, e)),
        }
        // Existe: ¿caducado?
        if let Some((tit, m)) = leer_bloqueo(&p) {
            let now = hora_servidor(dir)?;
            let edad = now.saturating_sub(m);
            if edad > ttl_ms {
                let r = d.join(format!("{}.roto-{}", nombre, nuevo_token()));
                if fs::rename(&p, &r).is_ok() {
                    let era = leer_bloqueo(&r);
                    if era.as_ref().map(|(x, _)| x.token == tit.token).unwrap_or(false) {
                        roto = Some(tit.clone());
                        let _ = fs::remove_file(&r);
                        roturas += 1;
                        if roturas > 5 { i += 1; }
                        continue; // reintentar enseguida, sin gastar un intento
                    }
                    // Nos llevamos un bloqueo recién creado por otro: lo devolvemos sin pisar a nadie.
                    if let Some((otro, _)) = era {
                        if let Ok(mut f) = OpenOptions::new().write(true).create_new(true).open(&p) {
                            let _ = f.write_all(&serde_json::to_vec(&otro).unwrap_or_default()).and_then(|_| f.sync_all());
                        }
                    }
                    let _ = fs::remove_file(&r);
                }
            }
            ultimo = Some((tit, edad));
        }
        i += 1;
        if i < intentos { std::thread::sleep(Duration::from_millis(espera_ms)); }
    }
    let (titular, edad) = ultimo.map(|(b, e)| (Some(b), Some(e))).unwrap_or((None, None));
    Ok(EstadoBloqueo { obtenido: false, token: None, titular, edad, roto, intentos })
}

/// Comprueba que el bloqueo sigue siendo nuestro.
pub fn bloqueo_vigente(dir: &str, nombre: &str, token: &str) -> bool {
    leer_bloqueo(&Path::new(dir).join(nombre)).map(|(b, _)| b.token == token).unwrap_or(false)
}
/// Renueva el bloqueo (actualiza su fecha de modificación) si sigue siendo nuestro.
pub fn renovar(dir: &str, nombre: &str, token: &str) -> Res<bool> {
    let p = Path::new(dir).join(nombre);
    match leer_bloqueo(&p) {
        Some((b, _)) if b.token == token => {
            let mut f = OpenOptions::new().write(true).truncate(true).open(&p).map_err(|e| err(&p, e))?;
            f.write_all(&serde_json::to_vec(&b).map_err(|e| e.to_string())?).and_then(|_| f.sync_all()).map_err(|e| err(&p, e))?;
            Ok(true)
        }
        _ => Ok(false),
    }
}
/// Libera el bloqueo solo si es nuestro.
pub fn liberar(dir: &str, nombre: &str, token: &str) -> Res<bool> {
    let p = Path::new(dir).join(nombre);
    match leer_bloqueo(&p) {
        Some((b, _)) if b.token == token => {
            let mut ultimo = None;
            for i in 0..10u64 {
                match fs::remove_file(&p) {
                    Ok(_) => return Ok(true),
                    Err(e) if e.kind() == ErrorKind::NotFound => return Ok(true),
                    Err(e) if transitorio(&e) => { ultimo = Some(e); std::thread::sleep(Duration::from_millis(20 * (i + 1))); }
                    Err(e) => return Err(err(&p, e)),
                }
            }
            Err(err(&p, ultimo.map(|e| e.to_string()).unwrap_or_default()))
        }
        _ => Ok(false),
    }
}
pub fn titular(dir: &str, nombre: &str) -> Res<Option<(Bloqueo, u64)>> {
    let p = Path::new(dir).join(nombre);
    match leer_bloqueo(&p) {
        Some((b, m)) => Ok(Some((b, hora_servidor(dir)?.saturating_sub(m)))),
        None => Ok(None),
    }
}

// ---------------------------------------------------------------- publicación

#[derive(Serialize, Debug)]
pub struct Publicacion {
    pub revision: u64,
    pub anterior: u64,
    pub copia: Option<String>,
    pub m: u64,
}

fn revision_de(texto: &str) -> Res<u64> {
    let v: serde_json::Value = serde_json::from_str(texto).map_err(|e| format!("JSON no válido: {}", e))?;
    Ok(v.get("revision").and_then(|r| r.as_u64()).unwrap_or(0))
}
fn sello_de(texto: &str) -> Option<String> {
    let v: serde_json::Value = serde_json::from_str(texto).ok()?;
    v.get("publicadoPor").and_then(|p| p.get("sello")).and_then(|s| s.as_str()).map(String::from)
}

fn fecha_ymd(ms_: u64) -> String {
    // conversión civil desde días Unix (algoritmo de Howard Hinnant), sin dependencias
    let z = (ms_ / 86_400_000) as i64 + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    format!("{:04}{:02}{:02}", if m <= 2 { y + 1 } else { y }, m, d)
}

/// Copia la versión vigente en `historial/` (por revisión y una por día) y poda las antiguas.
fn guardar_copia(dir: &Path, fichero: &str, texto: &str, rev: u64, max: usize) -> Res<String> {
    let stem = fichero.trim_end_matches(".json");
    let h = dir.join("historial");
    fs::create_dir_all(h.join("diario")).map_err(|e| err(&h, e))?;
    let nombre = format!("{}-r{:07}.json", stem, rev);
    let p = h.join(&nombre);
    if !p.exists() {
        escribir_atomico(&p.to_string_lossy(), texto.as_bytes())?;
    }
    let dia = h.join("diario").join(format!("{}-{}.json", stem, fecha_ymd(ahora_ms())));
    if !dia.exists() {
        let _ = escribir_atomico(&dia.to_string_lossy(), texto.as_bytes());
    }
    let pre = format!("{}-r", stem);
    let mut revs: Vec<String> = fs::read_dir(&h).map_err(|e| err(&h, e))?.flatten()
        .map(|e| e.file_name().to_string_lossy().into_owned())
        .filter(|n| n.starts_with(&pre) && n.ends_with(".json")).collect();
    revs.sort();
    if revs.len() > max {
        for n in &revs[..revs.len() - max] {
            let _ = fs::remove_file(h.join(n));
        }
    }
    Ok(format!("historial/{}", nombre))
}

/// Publica `texto` como nueva versión de `dir/fichero`.
///
/// Exige: bloqueo vigente con `token`; revisión actual == `esperada` (si se indica); revisión del
/// texto nuevo == actual + 1. Vuelve a comprobar bloqueo y revisión justo antes de reemplazar y
/// relee después para verificar el sello (`publicadoPor.sello`) y la revisión.
pub fn publicar(dir: &str, fichero: &str, bloqueo: &str, token: &str, esperada: Option<u64>, texto: &str, max_copias: usize) -> Res<Publicacion> {
    let d = Path::new(dir);
    let dest = d.join(fichero);
    if !bloqueo_vigente(dir, bloqueo, token) {
        return Err("BLOQUEO_PERDIDO: el bloqueo ya no es de este equipo".into());
    }
    let actual_txt = leer(&dest.to_string_lossy())?;
    let actual = match &actual_txt { Some(l) => revision_de(&l.texto)?, None => 0 };
    if let Some(e) = esperada {
        if e != actual {
            return Err(format!("REVISION_CAMBIADA: se esperaba la revisión {} y la oficial es {}", e, actual));
        }
    }
    let nueva = revision_de(texto)?;
    if nueva != actual + 1 {
        return Err(format!("REVISION_INVALIDA: la nueva revisión debe ser {} y es {}", actual + 1, nueva));
    }
    let copia = match &actual_txt {
        Some(l) if max_copias > 0 => Some(guardar_copia(d, fichero, &l.texto, actual, max_copias)?),
        _ => None,
    };
    let tmp = temporal_junto_a(&dest);
    escribir_sincronizado(&tmp, texto.as_bytes())?;
    // Segunda comprobación justo antes de reemplazar.
    let ok_bloq = bloqueo_vigente(dir, bloqueo, token);
    let ok_rev = match leer(&dest.to_string_lossy())? { Some(l) => revision_de(&l.texto)? == actual, None => actual == 0 };
    if !ok_bloq || !ok_rev {
        let _ = fs::remove_file(&tmp);
        return Err(if !ok_bloq { "BLOQUEO_PERDIDO: el bloqueo cambió durante la publicación".into() } else { "REVISION_CAMBIADA: otro equipo publicó durante la publicación".into() });
    }
    renombrar_con_reintentos(&tmp, &dest).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        e
    })?;
    let fin = leer(&dest.to_string_lossy())?.ok_or_else(|| "VERIFICACION: el fichero oficial no existe tras publicar".to_string())?;
    if revision_de(&fin.texto)? != nueva || sello_de(&fin.texto) != sello_de(texto) {
        return Err("VERIFICACION: el fichero oficial no contiene lo publicado; revisa el historial".into());
    }
    Ok(Publicacion { revision: nueva, anterior: actual, copia, m: fin.m })
}

/// Borra una carpeta de pruebas. Solo se permite si su nombre empieza por `prueba-`, para no borrar datos por error.
pub fn borrar_prueba(dir: &str) -> Res<()> {
    let p = Path::new(dir);
    let nombre = p.file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
    if !nombre.starts_with("prueba-") {
        return Err(format!("Solo se pueden borrar carpetas de prueba (prueba-…): {}", dir));
    }
    match fs::remove_dir_all(p) {
        Ok(_) => Ok(()),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(()),
        Err(e) => Err(err(p, e)),
    }
}

/// Copia un fichero (para restaurar o duplicar).
pub fn copiar(de: &str, a: &str) -> Res<()> {
    let t = fs::read(de).map_err(|e| err(Path::new(de), e))?;
    escribir_atomico(a, &t)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fecha() {
        assert_eq!(fecha_ymd(0), "19700101");
        assert_eq!(fecha_ymd(1_764_028_800_000), "20251125");
        assert_eq!(fecha_ymd(951_782_400_000), "20000229");
    }
}
