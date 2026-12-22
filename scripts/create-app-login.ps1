# Run once on the home server, from any folder:
#   ./scripts/create-app-login.ps1 -DeployPath 'C:\path\to\nook'
# Creates a SQL login that owns only the Nook database and stores it in .env, so the
# app no longer connects as the server administrator (sa). Run again to rotate it.
param(
    [Parameter(Mandatory=$true)][string]$DeployPath,
    [string]$Container = 'nook-db',
    [string]$Database = 'Nook',
    [string]$Login = 'nook_app'
)
$ErrorActionPreference = 'Stop'
foreach ($value in @($Database, $Login)) { if ($value -notmatch '^[A-Za-z0-9_]+$') { throw 'Use letters, digits and underscores only.' } }
$envFile = Join-Path $DeployPath '.env'
if (!(Test-Path -LiteralPath $envFile -PathType Leaf)) { throw '.env not found in the deployment folder.' }

$bytes = New-Object byte[] 24
$generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
# Hex plus fixed characters satisfies SQL Server's complexity rule without characters
# that need escaping in .env or a connection string.
$password = 'Nk1' + [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()

$sql = @"
SET NOCOUNT ON;
IF DB_ID(N'$Database') IS NULL THROW 50000, 'The Nook database does not exist yet.', 1;
IF SUSER_ID(N'$Login') IS NULL CREATE LOGIN [$Login] WITH PASSWORD = N'$password', DEFAULT_DATABASE = [$Database];
ELSE ALTER LOGIN [$Login] WITH PASSWORD = N'$password';
GO
USE [$Database];
GO
IF USER_ID(N'$Login') IS NULL CREATE USER [$Login] FOR LOGIN [$Login];
ALTER ROLE db_owner ADD MEMBER [$Login];
GO
"@ -replace "`r", ''
# sed removes the byte order mark Windows PowerShell 5.1 can put before piped text.
$output = $sql | & docker exec -i $Container bash -c 'LC_ALL=C sed ''1s/^\xEF\xBB\xBF//'' | SQLCMDPASSWORD=$MSSQL_SA_PASSWORD /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b'
if ($LASTEXITCODE -ne 0) { throw "Could not create the login: $($output -join ' ')" }

$lines = @(Get-Content -LiteralPath $envFile | Where-Object { $_ -notmatch '^\s*SQL_APP_(USER|PASSWORD)\s*=' })
$lines += "SQL_APP_USER=$Login"
$lines += "SQL_APP_PASSWORD=$password"
[System.IO.File]::WriteAllText($envFile, ($lines -join [Environment]::NewLine) + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "Login $Login is ready and saved in .env. Restart Nook to use it: docker compose up -d --no-deps nook"
