// Ámbito de la app de escritorio: las órdenes de fichero solo tocan carpetas que el usuario eligió o confirmó.
use almacen::ambito::*;
use almacen::nuevo_token;
use std::path::PathBuf;

fn tmp(n: &str) -> PathBuf {
    let p = std::env::temp_dir().join(format!("ambito-{}-{}", n, nuevo_token()));
    std::fs::create_dir_all(&p).unwrap();
    p
}
fn s(p: &PathBuf) -> String { p.to_string_lossy().into_owned() }
fn j(p: &PathBuf, r: &str) -> String { s(&p.join(r)) }

#[test]
fn solo_dentro_de_las_carpetas_autorizadas() {
    let base = tmp("raiz");
    let proy = base.join("proyecto");
    let mut a = Ambito::default();
    assert!(a.comprobar(&j(&proy, "registro.json")).is_err(), "sin autorizar, nada");
    a.autorizar(&s(&proy)).unwrap();
    assert!(a.comprobar(&j(&proy, "registro.json")).is_ok());
    assert!(a.comprobar(&j(&proy, "vv/adjuntos/a.pdf")).is_ok());
    assert!(a.comprobar(&s(&proy)).is_ok(), "la propia carpeta");
    assert!(a.comprobar(&j(&base, "otro/x.json")).is_err());
    assert!(a.comprobar(&j(&base, "proyecto-otro/x.json")).is_err(), "un prefijo no es la misma carpeta");
    let e = a.comprobar(&j(&proy, "../fuera.json")).unwrap_err();
    assert!(e.starts_with("SIN_ACCESO"), "{}", e);
    assert!(a.comprobar("relativa/x.json").is_err(), "rutas relativas, no");
    assert!(a.comprobar("").is_err());
}

#[test]
fn la_copia_previa_de_un_proyecto_reemplazado_va_junto_a_su_carpeta() {
    let base = tmp("copia");
    let mut a = Ambito::default();
    a.autorizar(&j(&base, "proyecto")).unwrap();
    assert!(a.comprobar(&j(&base, "proyecto-copia-20261209101500/registro.json")).is_ok());
    assert!(a.comprobar(&j(&base, "proyecto-copia-x/registro.json")).is_err());
    assert!(a.comprobar(&j(&base, "otro-copia-20261209101500/registro.json")).is_err());
}

#[test]
fn ficheros_sueltos_elegidos_en_un_dialogo() {
    let base = tmp("sueltos");
    let mut a = Ambito::default();
    let destino = j(&base, "export/informe.csv");
    assert!(a.comprobar(&destino).is_err());
    a.permitir_fichero(&destino).unwrap();
    assert!(a.comprobar(&destino).is_ok());
    assert!(a.comprobar(&j(&base, "export/otro.csv")).is_err(), "solo ese fichero, no su carpeta");
}

#[test]
fn no_se_autorizan_raices_demasiado_amplias() {
    let mut a = Ambito::default();
    assert!(a.autorizar(if cfg!(windows) { "C:\\" } else { "/" }).is_err());
    if let Some(h) = std::env::var_os(if cfg!(windows) { "USERPROFILE" } else { "HOME" }) {
        assert!(a.autorizar(&h.to_string_lossy()).is_err(), "la carpeta personal entera, no");
    }
    assert!(a.autorizar("relativa").is_err());
}

#[test]
fn se_guarda_y_se_recupera() {
    let base = tmp("persist");
    let f = base.join("ambito.json");
    let mut a = Ambito::default();
    a.autorizar(&j(&base, "p1")).unwrap();
    a.permitir_fichero(&j(&base, "suelto.csv")).unwrap();
    a.guardar(&f).unwrap();
    let b = Ambito::cargar(&f);
    assert!(b.comprobar(&j(&base, "p1/x.json")).is_ok());
    assert!(b.comprobar(&j(&base, "suelto.csv")).is_err(), "los ficheros sueltos duran solo la sesión");
    assert!(Ambito::cargar(&base.join("no-existe.json")).comprobar(&j(&base, "p1/x.json")).is_err());
    std::fs::write(&f, "{dañado").unwrap();
    assert!(Ambito::cargar(&f).comprobar(&j(&base, "p1/x.json")).is_err(), "un fichero dañado no da acceso");
}

#[test]
fn mayusculas_en_windows_y_macos() {
    let base = tmp("May");
    let mut a = Ambito::default();
    a.autorizar(&j(&base, "Proyecto")).unwrap();
    let otra = j(&base, "PROYECTO/x.json");
    assert_eq!(a.comprobar(&otra).is_ok(), cfg!(any(windows, target_os = "macos")));
}

#[test]
fn nombres_de_fichero_simples() {
    assert!(nombre_simple("oficial.json").is_ok());
    assert!(nombre_simple(".lock").is_ok());
    for m in ["", ".", "..", "../x", "a/b", "a\\b", "C:x", "x\u{0}"] { assert!(nombre_simple(m).is_err(), "{:?}", m); }
}

#[test]
fn ejecutables_no_se_abren() {
    let base = tmp("ejec");
    for n in ["setup.exe", "x.BAT", "a.ps1", "s.sh", "App.app", "m.command", "x.js", "l.lnk", "p.jar"] {
        assert!(es_ejecutable(&base.join(n)), "{}", n);
    }
    for n in ["informe.pdf", "datos.xlsx", "foto.png", "notas.txt"] { assert!(!es_ejecutable(&base.join(n)), "{}", n); }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let f = base.join("sin-extension");
        std::fs::write(&f, "#!/bin/sh\n").unwrap();
        std::fs::set_permissions(&f, std::fs::Permissions::from_mode(0o755)).unwrap();
        assert!(es_ejecutable(&f), "fichero con permiso de ejecución");
    }
}
