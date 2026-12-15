# Propiedad: Asociación Civil Castillo de Chancay
# Ruc: 20601172420
# Desarrollado por: David Coragua
# Versión: V1.0
#
# Prepara la base CHBD015_RYT en PostgreSQL (lo ejecuta el DBA una sola vez por servidor y entorno).
#
#   powershell -ExecutionPolicy Bypass -File base-de-datos\postgres\preparar_postgres.ps1 -Entorno DE
#
# Qué hace:
#   1. Pide la contraseña del usuario «postgres» (no se guarda en ningún lado).
#   2. Crea los roles chbd015_ryt_owner (dueño), chbd015_ryt_app (aplicación) y chbd015_ryt_lectura (analítica)
#      con contraseñas aleatorias, y la base de datos CHBD015_RYT.
#   3. Crea tablas, índices y vista del entorno pedido (TB_<ENTORNO>_CHBD015_*) y aplica los permisos.
#   4. Escribe en .env los datos de conexión de la aplicación. La contraseña del dueño se muestra UNA vez:
#      guárdala en el gestor de contraseñas de Tecnología (EST-DAT-001 A07).
param(
    [ValidateSet('DE', 'QA', 'PR')] [string] $Entorno = 'DE',
    [string] $BaseDatos = 'CHBD015_RYT',
    [string] $Servidor = 'localhost',
    [int] $Puerto = 5432,
    [string] $Psql = 'C:\Program Files\PostgreSQL\17\bin\psql.exe'
)
$ErrorActionPreference = 'Stop'
$raiz = Resolve-Path (Join-Path $PSScriptRoot '..\..')
if (-not (Test-Path $Psql)) { throw "No se encontró psql en $Psql. Indica la ruta con -Psql." }

function Nueva-Clave { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 32 | ForEach-Object { [char]$_ }) }
function Ejecutar-Psql([string] $usuario, [string] $clave, [string] $base, [string] $sql) {
    $env:PGPASSWORD = $clave
    try {
        $sql | & $Psql -X -q -v ON_ERROR_STOP=1 -h $Servidor -p $Puerto -U $usuario -d $base
        if ($LASTEXITCODE -ne 0) { throw "psql terminó con error ($usuario@$base)." }
    } finally { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue }
}

$segura = Read-Host "Contraseña del usuario postgres en $Servidor`:$Puerto" -AsSecureString
$postgres = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($segura))
$claves = @{ owner = Nueva-Clave; app = Nueva-Clave; lectura = Nueva-Clave }
$crearBd = if ($Entorno -eq 'DE') { 'CREATEDB' } else { 'NOCREATEDB' }   # en desarrollo la app crea la base temporal de pruebas

Write-Host "1/3 Roles y base de datos $BaseDatos..."
Ejecutar-Psql 'postgres' $postgres 'postgres' @"
DO `$`$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'chbd015_ryt_owner') THEN CREATE ROLE chbd015_ryt_owner LOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'chbd015_ryt_app') THEN CREATE ROLE chbd015_ryt_app LOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'chbd015_ryt_lectura') THEN CREATE ROLE chbd015_ryt_lectura LOGIN; END IF;
END `$`$;
ALTER ROLE chbd015_ryt_owner PASSWORD '$($claves.owner)' NOSUPERUSER NOCREATEROLE NOCREATEDB;
ALTER ROLE chbd015_ryt_app PASSWORD '$($claves.app)' NOSUPERUSER NOCREATEROLE $crearBd;
ALTER ROLE chbd015_ryt_lectura PASSWORD '$($claves.lectura)' NOSUPERUSER NOCREATEROLE NOCREATEDB;
SELECT 'CREATE DATABASE "$BaseDatos" OWNER chbd015_ryt_owner ENCODING ''UTF8'' TEMPLATE template0'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = '$BaseDatos') \gexec
REVOKE ALL ON DATABASE "$BaseDatos" FROM PUBLIC;
GRANT CONNECT ON DATABASE "$BaseDatos" TO chbd015_ryt_app, chbd015_ryt_lectura;
"@
$postgres = $null

Write-Host "2/3 Tablas, vista y permisos del entorno $Entorno..."
$esquema = (Get-Content (Join-Path $PSScriptRoot 'CHBD015_RYT.sql') -Raw -Encoding UTF8) -replace '\{E\}', $Entorno
$permisos = (Get-Content (Join-Path $PSScriptRoot 'CHBD015_RYT_permisos.sql') -Raw -Encoding UTF8) -replace '\{E\}', $Entorno
Ejecutar-Psql 'chbd015_ryt_owner' $claves.owner $BaseDatos ($esquema + "`n" + $permisos)

Write-Host "3/3 Conexión de la aplicación en .env..."
$archivo = Join-Path $raiz '.env'
$lineas = if (Test-Path $archivo) { Get-Content $archivo -Encoding UTF8 } else { @() }
$valores = [ordered]@{ ENTORNO = $Entorno; DB_NAME = $BaseDatos; DB_HOST = $Servidor; DB_PORT = "$Puerto";
                       DB_USER = 'chbd015_ryt_app'; DB_PASSWORD = $claves.app }
foreach ($k in $valores.Keys) {
    $lineas = @($lineas | Where-Object { $_ -notmatch "^\s*$k\s*=" }) + "$k=$($valores[$k])"
}
Set-Content $archivo $lineas -Encoding UTF8

Write-Host ""
Write-Host "Listo. Base $BaseDatos (entorno $Entorno) preparada y .env actualizado." -ForegroundColor Green
Write-Host "Guarda estas contraseñas en el gestor de contraseñas de Tecnología (no se vuelven a mostrar):" -ForegroundColor Yellow
Write-Host "  chbd015_ryt_owner   (DBA, despliegues): $($claves.owner)"
Write-Host "  chbd015_ryt_lectura (Data Analítica):   $($claves.lectura)"
