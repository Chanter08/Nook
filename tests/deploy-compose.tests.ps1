$ErrorActionPreference = 'Stop'
$root = Join-Path ([System.IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $root | Out-Null
try {
    $hostPath = Join-Path $root 'host'
    New-Item -ItemType Directory -Path $hostPath | Out-Null
    $base = Join-Path $root 'repo.yml'
    $key = Join-Path $root 'firebase.json'
    $local = Join-Path $hostPath 'docker-compose.yml'
    $override = Join-Path $hostPath 'docker-compose.override.yml'
    Set-Content -LiteralPath $base -Value 'services: {}'
    Set-Content -LiteralPath $local -Value '# local custom file'
    Set-Content -LiteralPath (Join-Path $hostPath '.env') -Value 'LOCAL_VALUE=preserve'
    Set-Content -LiteralPath $key -Value '{"project_id":"nook-test","private_key":"must-not-be-copied"}'
    $script = Join-Path $PSScriptRoot '../scripts/prepare-deploy-compose.ps1'
    & $script -DeployPath $hostPath -RepositoryCompose $base -FirebaseCredentialFile $key
    $content = Get-Content -LiteralPath $override -Raw
    foreach ($expected in @('nook-test','/run/secrets/firebase.json','read_only: true','create_host_path: false')) {
        if (!$content.Contains($expected)) { throw "Missing override setting: $expected" }
    }
    if ($content.Contains('must-not-be-copied')) { throw 'Secret material was copied.' }
    if (@(Get-ChildItem -LiteralPath $hostPath -Filter '*.bak').Count -ne 1) { throw 'Original local configuration was not backed up.' }
    Add-Content -LiteralPath $override -Value '# local override preserved'
    $before = (Get-FileHash -LiteralPath $override).Hash
    Set-Content -LiteralPath $base -Value "# newer release"
    & $script -DeployPath $hostPath -RepositoryCompose $base -FirebaseCredentialFile $key
    if ((Get-FileHash -LiteralPath $override).Hash -ne $before) { throw 'Local override was overwritten.' }
    if ((Get-Content -LiteralPath (Join-Path $hostPath '.env') -Raw).Trim() -ne 'LOCAL_VALUE=preserve') { throw '.env changed.' }
    if (@(Get-ChildItem -LiteralPath $hostPath -Filter '*.bak').Count -ne 2) { throw 'Previous backup was overwritten.' }
    Write-Host 'Persistent Compose configuration regression tests passed.'
} finally { Remove-Item -LiteralPath $root -Recurse -Force }
