# Compilar Vértice para Windows a mano

Normalmente los instaladores de Windows se compilan en GitHub Actions (**Actions › Escritorio · Windows › Run workflow**). Esta guía es para cuando no se puede, por ejemplo porque la cuenta se ha quedado sin minutos de Actions: el resultado es el mismo `.msi` y `-setup.exe` sin firmar.

macOS no se ve afectado: Codemagic lo compila por su cuenta en cada push a `main` (`codemagic.yaml`).

## 1. Preparar el equipo (solo la primera vez)

Windows 10 u 11 de 64 bits. Abre **PowerShell** y ejecuta, una a una:

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```

```powershell
winget install --id Rustlang.Rustup -e
```

```powershell
winget install --id Microsoft.VisualStudio.2022.BuildTools -e --override "--passive --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
```

```powershell
winget install --id Git.Git -e
```

- Las herramientas de compilación de Visual Studio (C++) son necesarias para Rust en Windows; tardan unos minutos en instalarse.
- WebView2 ya viene con Windows 11; en Windows 10 se instala con Microsoft Edge o desde <https://developer.microsoft.com/microsoft-edge/webview2/>.
- WiX (para el `.msi`) y NSIS (para el `-setup.exe`) **no** hay que instalarlos: Tauri los descarga solo en la primera compilación.

**Cierra y vuelve a abrir PowerShell** para que encuentre `node`, `cargo` y `git`, y comprueba:

```powershell
node --version; cargo --version; git --version
```

## 2. Descargar el código

```powershell
git clone https://github.com/zamuelillo/Modular.git
```

```powershell
cd Modular
```

Si ya lo tenías clonado, actualízalo con `git pull`.

## 3. Compilar

```powershell
cd escritorio
```

```powershell
npm install --no-audit --no-fund
```

```powershell
npx tauri build --bundles msi,nsis
```

La primera vez tarda 10–15 minutos (compila todas las dependencias de Rust); las siguientes, bastante menos.

Los instaladores quedan en:

| Instalador | Ruta |
| --- | --- |
| MSI | `escritorio\src-tauri\target\release\bundle\msi\Vértice_<versión>_x64_es-ES.msi` |
| Setup (NSIS, por usuario) | `escritorio\src-tauri\target\release\bundle\nsis\Vértice_<versión>_x64-setup.exe` |

Para abrir la carpeta: `explorer src-tauri\target\release\bundle`

## 4. (Opcional) Pruebas del almacén y programa de concurrencia

Lo mismo que hace el workflow de GitHub, desde la raíz del repositorio:

```powershell
cd ..\motor\almacen
```

```powershell
cargo test --release
```

```powershell
cargo build --release --bin prueba-concurrencia
```

El programa queda en `motor\almacen\target\release\prueba-concurrencia.exe`.

## Problemas frecuentes

- **`link.exe not found` o `MSVC` no encontrado:** faltan las herramientas de compilación de C++. Repite el tercer `winget` o, en el instalador de Visual Studio, marca «Desarrollo para el escritorio con C++».
- **`cargo` o `node` no se reconocen:** cierra y abre PowerShell después de instalarlos.
- **Falla la descarga de WiX o NSIS:** suele ser el proxy o el antivirus; vuelve a lanzar `npx tauri build`.
- **Windows SmartScreen avisa al instalar:** es normal, el instalador no está firmado. **Más información › Ejecutar de todas formas.**
