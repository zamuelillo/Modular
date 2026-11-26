use almacen::*;
use std::path::PathBuf;
use std::process::Command;
use std::time::{Duration, SystemTime};

fn tmpdir(n: &str) -> String {
    let p: PathBuf = std::env::temp_dir().join(format!("almacen-{}-{}", n, nuevo_token()));
    std::fs::create_dir_all(&p).unwrap();
    p.to_string_lossy().into_owned()
}
fn doc(rev: u64, extra: &str) -> String {
    format!(r#"{{"revision":{},"publicadoPor":{{"sello":"{}"}},"x":"{}"}}"#, rev, nuevo_token(), extra)
}

#[test]
fn bloqueo_exclusivo_y_liberacion_con_token() {
    let d = tmpdir("excl");
    let a = bloquear(&d, "o.lock", "DOM\\ana", "PC1", 30_000, 1, 1).unwrap();
    assert!(a.obtenido);
    let b = bloquear(&d, "o.lock", "DOM\\luis", "PC2", 30_000, 3, 5).unwrap();
    assert!(!b.obtenido);
    assert_eq!(b.titular.unwrap().cuenta, "DOM\\ana");
    assert!(!liberar(&d, "o.lock", "otro-token").unwrap(), "no se libera un bloqueo ajeno");
    assert!(renovar(&d, "o.lock", a.token.as_ref().unwrap()).unwrap());
    assert!(liberar(&d, "o.lock", a.token.as_ref().unwrap()).unwrap());
    assert!(bloquear(&d, "o.lock", "DOM\\luis", "PC2", 30_000, 1, 1).unwrap().obtenido);
}

#[test]
fn bloqueo_caducado_se_rompe_con_el_reloj_del_servidor() {
    let d = tmpdir("cad");
    let a = bloquear(&d, "o.lock", "DOM\\ana", "PC1", 30_000, 1, 1).unwrap();
    let f = std::fs::OpenOptions::new().write(true).open(PathBuf::from(&d).join("o.lock")).unwrap();
    f.set_modified(SystemTime::now() - Duration::from_secs(120)).unwrap();
    drop(f);
    let b = bloquear(&d, "o.lock", "DOM\\luis", "PC2", 30_000, 1, 5).unwrap();
    assert!(b.obtenido, "romper un bloqueo caducado no gasta el único intento");
    assert_eq!(b.roto.unwrap().token, a.token.unwrap());
    assert!(!bloqueo_vigente(&d, "o.lock", "x"));
}

#[test]
fn publicacion_condicionada_a_la_revision_con_copias() {
    let d = tmpdir("pub");
    let t = bloquear(&d, "o.lock", "a", "e", 30_000, 1, 1).unwrap().token.unwrap();
    let p = publicar(&d, "oficial.json", "o.lock", &t, Some(0), &doc(1, "uno"), 3).unwrap();
    assert_eq!((p.anterior, p.revision), (0, 1));
    assert!(publicar(&d, "oficial.json", "o.lock", &t, Some(0), &doc(1, "otra"), 3).unwrap_err().starts_with("REVISION_CAMBIADA"));
    assert!(publicar(&d, "oficial.json", "o.lock", &t, Some(1), &doc(3, "salto"), 3).unwrap_err().starts_with("REVISION_INVALIDA"));
    assert!(publicar(&d, "oficial.json", "o.lock", "ajeno", Some(1), &doc(2, "x"), 3).unwrap_err().starts_with("BLOQUEO_PERDIDO"));
    for r in 2..=6 {
        let p = publicar(&d, "oficial.json", "o.lock", &t, Some(r - 1), &doc(r, "n"), 3).unwrap();
        assert_eq!(p.copia.unwrap(), format!("historial/oficial-r{:07}.json", r - 1));
    }
    let h = listar(&format!("{}/historial", d)).unwrap();
    let revs: Vec<_> = h.iter().filter(|e| !e.d).map(|e| e.n.clone()).collect();
    assert_eq!(revs, vec!["oficial-r0000003.json", "oficial-r0000004.json", "oficial-r0000005.json"], "se conservan las últimas N");
    assert_eq!(listar(&format!("{}/historial/diario", d)).unwrap().len(), 1, "una copia diaria");
    let l = leer(&format!("{}/oficial.json", d)).unwrap().unwrap();
    assert!(l.texto.contains("\"revision\":6"));
    assert!(listar(&d).unwrap().iter().all(|e| !e.n.ends_with(".tmp")), "sin temporales");
}

#[test]
fn solo_se_borran_carpetas_de_prueba() {
    let d = tmpdir("borrar");
    let p = format!("{}/prueba-x", d);
    escribir_atomico(&format!("{}/a.json", p), b"{}").unwrap();
    assert!(borrar_prueba(&d).is_err());
    borrar_prueba(&p).unwrap();
    assert!(!std::path::Path::new(&p).exists());
}

#[test]
fn identidad_y_hora_servidor() {
    let i = identidad();
    assert!(!i.cuenta.is_empty() && !i.equipo.is_empty());
    let d = tmpdir("hora");
    let h = hora_servidor(&d).unwrap();
    assert!(h.abs_diff(ahora_ms()) < 5_000);
}

/// Varios procesos compiten a la vez por el mismo JSON: ninguna operación confirmada se pierde.
#[test]
fn varios_procesos_sin_escrituras_perdidas() {
    let d = tmpdir("multi");
    let exe = env!("CARGO_BIN_EXE_prueba-concurrencia");
    let hijos: Vec<_> = (0..4)
        .map(|i| Command::new(exe).args(["ejecutar", "--carpeta", &d, "--ciclos", "40", "--id", &format!("P{}", i)]).spawn().unwrap())
        .collect();
    for mut h in hijos { assert!(h.wait().unwrap().success()); }
    let out = Command::new(exe).args(["verificar", "--carpeta", &d]).output().unwrap();
    let txt = String::from_utf8_lossy(&out.stdout);
    assert!(out.status.success(), "{}", txt);
    assert!(txt.contains("Contador 160 · revisión 160"), "{}", txt);
}

/// Un proceso muere con el bloqueo tomado: los demás lo recuperan al caducar.
#[test]
fn recuperacion_tras_bloqueo_abandonado() {
    let d = tmpdir("aband");
    let sub = format!("{}/prueba-concurrencia", d);
    std::fs::create_dir_all(&sub).unwrap();
    let b = bloquear(&sub, "contador.json.lock", "muerto", "PCX", 30_000, 1, 1).unwrap();
    assert!(b.obtenido);
    let f = std::fs::OpenOptions::new().write(true).open(PathBuf::from(&sub).join("contador.json.lock")).unwrap();
    f.set_modified(SystemTime::now() - Duration::from_secs(3)).unwrap();
    drop(f);
    let exe = env!("CARGO_BIN_EXE_prueba-concurrencia");
    let out = Command::new(exe).args(["ejecutar", "--carpeta", &d, "--ciclos", "5", "--id", "V", "--ttl", "2000"]).output().unwrap();
    let txt = String::from_utf8_lossy(&out.stdout);
    assert!(txt.contains("confirmados 5"), "{}", txt);
    assert!(txt.contains("bloqueos rotos 1"), "{}", txt);
}
