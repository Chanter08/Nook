# Takes and verifies a SQL backup inside the running database container.
# SQL is piped in and the password stays in the container's environment, because
# Windows PowerShell 5.1 drops double quotes passed to native programs. It can also put a
# UTF-8 byte order mark before piped text, which SQL Server rejects, so sed removes it.
param(
    [string]$Container = 'nook-db',
    [string]$Database = 'Nook',
    [int]$Keep = 14
)
$ErrorActionPreference = 'Stop'
if ($Database -notmatch '^[A-Za-z0-9_]+$') { throw 'Unexpected database name.' }

function Invoke-ContainerSql {
    param([string]$Sql)
    $output = ($Sql + "`nGO`n") | & docker exec -i $Container bash -c 'LC_ALL=C sed ''1s/^\xEF\xBB\xBF//'' | SQLCMDPASSWORD=$MSSQL_SA_PASSWORD /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -b -h -1 -W'
    if ($LASTEXITCODE -ne 0) { throw "Database backup step failed: $($output -join ' ')" }
    return ($output -join "`n")
}

$exists = Invoke-ContainerSql "SET NOCOUNT ON; SELECT CASE WHEN DB_ID(N'$Database') IS NULL THEN 'missing' ELSE 'present' END;"
if ($exists -match 'missing') {
    Write-Host "Database $Database does not exist yet; nothing to back up."
    return
}

$name = "$Database-deploy-$((Get-Date).ToUniversalTime().ToString('yyyyMMdd-HHmmss')).bak"
$path = "/var/opt/mssql/backup/$name"
Invoke-ContainerSql "BACKUP DATABASE [$Database] TO DISK = N'$path' WITH INIT, CHECKSUM;" | Out-Null
Invoke-ContainerSql "RESTORE VERIFYONLY FROM DISK = N'$path' WITH CHECKSUM;" | Out-Null
Write-Host "Database backup verified: backups/$name"

# Keep the newest deployment backups only; manually made backups are never touched.
$old = @(& docker exec $Container bash -c "ls -1 /var/opt/mssql/backup | grep -E '^$Database-deploy-[0-9]{8}-[0-9]{6}[.]bak`$' | sort -r | tail -n +$($Keep + 1)")
foreach ($file in $old) {
    if ($file) { & docker exec $Container rm -f "/var/opt/mssql/backup/$file" }
}
