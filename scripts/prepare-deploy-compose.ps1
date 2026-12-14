param(
    [Parameter(Mandatory=$true)][string]$DeployPath,
    [Parameter(Mandatory=$true)][string]$RepositoryCompose,
    [string]$FirebaseCredentialFile = 'C:\NookSecrets\firebase-service-account.json'
)
$ErrorActionPreference = 'Stop'
$target = Join-Path $DeployPath 'docker-compose.yml'
$envFile = Join-Path $DeployPath '.env'
$override = Join-Path $DeployPath 'docker-compose.override.yml'
if (!(Test-Path -LiteralPath $target -PathType Leaf) -or !(Test-Path -LiteralPath $envFile -PathType Leaf)) {
    throw 'Server docker-compose.yml or .env not found.'
}
# Create the machine-local overlay once. Never replace an existing overlay.
if (Test-Path -LiteralPath $FirebaseCredentialFile) {
    if (!(Test-Path -LiteralPath $FirebaseCredentialFile -PathType Leaf)) {
        throw 'Firebase credential path exists but is not a file. Restore the service-account JSON before deployment.'
    }
    if (!(Test-Path -LiteralPath $override)) {
        try {
            $credential = Get-Content -LiteralPath $FirebaseCredentialFile -Raw | ConvertFrom-Json
            $projectId = [string]$credential.project_id
        } catch { throw 'Firebase service-account JSON could not be read.' }
        if ($projectId -notmatch '^[a-z0-9][a-z0-9-]+$') {
            throw 'Firebase service-account JSON is missing a valid project_id.'
        }
        $credentialPath = (Resolve-Path -LiteralPath $FirebaseCredentialFile).Path.Replace('\','/').Replace("'","''")
        $yaml = @"
services:
  nook:
    environment:
      Firebase__ProjectId: '$projectId'
      GOOGLE_APPLICATION_CREDENTIALS: '/run/secrets/firebase.json'
    volumes:
      - type: bind
        source: '$credentialPath'
        target: /run/secrets/firebase.json
        read_only: true
        bind:
          create_host_path: false
"@
        [System.IO.File]::WriteAllText($override, $yaml + [Environment]::NewLine, (New-Object System.Text.UTF8Encoding($false)))
        Write-Host 'Created persistent local Firebase Compose override.'
    } else {
        Write-Host 'Preserving existing local Compose override.'
    }
}
if ((Get-FileHash -LiteralPath $target).Hash -ne (Get-FileHash -LiteralPath $RepositoryCompose).Hash) {
    $backup = "$target.$([DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffffff')).bak"
    Copy-Item -LiteralPath $target -Destination $backup
    Copy-Item -LiteralPath $RepositoryCompose -Destination $target -Force
}
