param([Parameter(Mandatory=$true)][string]$DeployPath)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $DeployPath
$compose = @('--env-file', '.env', '-f', 'docker-compose.yml')
if (Test-Path -LiteralPath 'docker-compose.override.yml' -PathType Leaf) {
    $compose += @('-f', 'docker-compose.override.yml')
}

function Invoke-Compose {
    param([string[]]$Arguments)
    & docker compose @compose @Arguments
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose command failed.' }
}

# Check merged configuration without logging its environment or secret values.
$modelJson = & docker compose @compose config --format json
if ($LASTEXITCODE -ne 0) { throw 'Could not validate merged Docker Compose configuration.' }
$model = ($modelJson -join [Environment]::NewLine) | ConvertFrom-Json
$nook = $model.services.nook
$firebaseExpected = Test-Path -LiteralPath 'C:\NookSecrets\firebase-service-account.json' -PathType Leaf
if ($firebaseExpected) {
    $mount = @($nook.volumes | Where-Object { $_.target -eq '/run/secrets/firebase.json' -and $_.read_only -eq $true -and $_.type -eq 'bind' })
    if ($mount.Count -ne 1 -or [string]::IsNullOrWhiteSpace($nook.environment.Firebase__ProjectId) -or
        $nook.environment.GOOGLE_APPLICATION_CREDENTIALS -ne '/run/secrets/firebase.json') {
        throw 'Firebase credentials exist but the merged Compose configuration is missing the read-only mount or Firebase settings. Fix docker-compose.override.yml before deploying.'
    }
    if (!(Test-Path -LiteralPath $mount[0].source -PathType Leaf)) {
        throw 'Configured Firebase bind source is not a readable host file.'
    }
}

Invoke-Compose -Arguments @('config','--services')
Invoke-Compose -Arguments @('pull','nook')
# A failed backup stops here, with the current version still running.
& (Join-Path $PSScriptRoot 'backup-database.ps1')
Invoke-Compose -Arguments @('run','--rm','--no-deps','nook','--migrate')
# Deploy only Nook; leave the database container and named volumes untouched.
Invoke-Compose -Arguments @('up','-d','--no-deps','nook')
if ($firebaseExpected) {
    & docker exec nook sh -c 'test -f /run/secrets/firebase.json && test -r /run/secrets/firebase.json'
    if ($LASTEXITCODE -ne 0) { throw 'Firebase credential mount is not readable in the deployed container.' }
    Write-Host 'Firebase credentials mount verified.'
}
$binding = & docker compose @compose port nook 8080
if ($LASTEXITCODE -ne 0 -or !("$binding" -match ':(\d+)$')) { throw 'Could not determine Nook health-check port.' }
$port = $Matches[1]
$healthy = $false
for ($attempt=0; $attempt -lt 20; $attempt++) {
    try {
        $response = Invoke-RestMethod -Uri "http://127.0.0.1:$port/health" -TimeoutSec 5
        if ($response.status -eq 'healthy') { $healthy = $true; break }
    } catch { }
    Start-Sleep -Seconds 3
}
if (!$healthy) { throw 'Nook did not report healthy after deployment.' }
Write-Host 'Nook deployment is healthy.'
