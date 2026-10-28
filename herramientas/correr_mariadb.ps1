# Corre las comprobaciones contra MariaDB en la base de PRUEBA del hosting (nunca la de produccion), sin dejar credenciales
# guardadas: host, usuario, base y clave se piden con entrada OCULTA, viven solo en variables de ESTE proceso y se borran al terminar.
#
# Uso (PowerShell, desde la raiz del repositorio):
#     .\herramientas\correr_mariadb.ps1             # probar-mariadb (esquema) y luego test:mariadb (pruebas de la aplicacion)
#     .\herramientas\correr_mariadb.ps1 -SoloProbar # solo probar-mariadb
#     .\herramientas\correr_mariadb.ps1 -Archivos pruebas/gaceta.test.mjs,pruebas/medios.test.mjs   # repite solo esos archivos
#
# Seguridad: se niega a correr si el nombre de la base no contiene "prueba". Los scripts de servidor/ ademas se niegan con
# OL_ENTORNO=prod y nunca imprimen host, usuario ni clave. test:mariadb VACIA las tablas de la base que se le indique.
# (Solo ASCII a proposito: Windows PowerShell 5.1 lee mal los acentos de un .ps1 sin marca de orden de bytes.)

param([switch]$SoloProbar, [string[]]$Archivos)

$ErrorActionPreference = "Stop"

function Leer-Oculto([string]$texto) {
    $seguro = Read-Host $texto -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seguro)
    try { return [Runtime.InteropServices.Marshal]::PtrToStringAuto($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

$servidor = Join-Path $PSScriptRoot "..\servidor"
if (-not (Test-Path (Join-Path $servidor "package.json"))) { throw "No encuentro la carpeta servidor junto a herramientas." }

Write-Host "Base de PRUEBA del hosting. Cada dato se escribe o se pega SIN que se vea en pantalla."
$base = Leer-Oculto "Nombre de la base (debe contener 'prueba')"
if ($base -notmatch "prueba") {
    Write-Host "El nombre de la base no contiene 'prueba': no se corre nada." -ForegroundColor Red
    exit 2
}
$servidorDb = Leer-Oculto "Host de la base"
$usuario = Leer-Oculto "Usuario de la base"
$clave = Leer-Oculto "Clave de la base"
$puerto = Read-Host "Puerto (Enter = 3306)"

$codigo = 1
try {
    $env:OL_MYSQL_HOST = $servidorDb
    $env:OL_MYSQL_USER = $usuario
    $env:OL_MYSQL_PASSWORD = $clave
    $env:OL_MYSQL_DATABASE = $base
    if ($puerto) { $env:OL_MYSQL_PORT = $puerto }
    Remove-Item Env:OL_ENTORNO -ErrorAction SilentlyContinue

    Push-Location $servidor
    Write-Host "`n== probar-mariadb (esquema, restricciones y formas de las columnas) =="
    npm run probar-mariadb
    $codigo = $LASTEXITCODE
    if ($codigo -eq 0 -and -not $SoloProbar) {
        Write-Host "`n== test:mariadb (pruebas de la aplicacion contra MariaDB; vacia las tablas de la base de prueba) =="
        if ($Archivos) { npm run test:mariadb -- @Archivos } else { npm run test:mariadb }
        $codigo = $LASTEXITCODE
    }
}
finally {
    Pop-Location -ErrorAction SilentlyContinue
    Remove-Item Env:OL_MYSQL_HOST, Env:OL_MYSQL_USER, Env:OL_MYSQL_PASSWORD, Env:OL_MYSQL_DATABASE, Env:OL_MYSQL_PORT -ErrorAction SilentlyContinue
    $clave = $null; $usuario = $null; $servidorDb = $null; $base = $null
}

if ($codigo -eq 0) { Write-Host "`nTodo paso contra MariaDB." -ForegroundColor Green }
else { Write-Host "`nHubo fallos (codigo $codigo). Pegue la salida de arriba: no contiene credenciales." -ForegroundColor Yellow }
exit $codigo
