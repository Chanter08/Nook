# 05 — Operations: deploy, troubleshoot and recover

[Home](../../README.md) · [Integrations](06-integrations.md)

## What the actual release workflow does

```mermaid
flowchart TD
  Dev["Feature branch / develop"] --> PR["PR checks"]
  PR --> Main["Push to main"]
  Main --> Verify["EF migration snapshot check"]
  Verify --> Build["Build Docker image"]
  Build --> Registry["GHCR latest + sha tag"]
  Registry --> Runner["Windows self-hosted runner"]
  Runner --> Config["Prepare base Compose; preserve local override"]
  Config --> Backup["Pull image; back up the database"]
  Backup --> Migrate["Run --migrate"]
  Migrate --> Start["Start/recreate Nook only"]
  Start --> Health["Check /health"]
```

The active workflow is .github/workflows/release.yml. It builds frontend with Node 22 and backend with .NET 9, then packages static frontend assets with the API. It publishes ghcr.io/chanter08/nook:latest and a commit-derived sha tag. The deploy job requires NOOK_DEPLOY_PATH and a running self-hosted Windows x64 runner with Docker access. It calls scripts/prepare-deploy-compose.ps1 and scripts/deploy-home.ps1.

The prepare script requires an existing deployment folder with docker-compose.yml and .env. It preserves any existing docker-compose.override.yml, creates a Firebase overlay if the expected local credential file is present and an overlay does not exist, and backs up the old base Compose before replacing it. The deploy script validates merged configuration, pulls Nook, applies migrations with --no-deps, starts Nook without restarting SQL, verifies the Firebase mount when applicable and polls /health.

deploy-home.ps1 runs scripts/backup-database.ps1 before migrating: a checksummed, verified backup named `Nook-deploy-<time>.bak` in ./backups. The newest 14 are kept. If the backup fails, the deployment stops and the running app is left alone. The running app is not stopped while migrations are applied, so keep migrations compatible with the previous version. The health check confirms database connectivity only, not every endpoint, integration or device command.

## Containers and persistence

| Container/volume | Role |
|---|---|
| nook | API and built UI, internal port 8080; NOOK_PORT defaults to host 8080 |
| nook-db | SQL Server 2022 Express, internal port 1433 |
| nook-sql | SQL data at /var/opt/mssql |
| nook-plant-images | Plant photos at /app/wwwroot/images/plants |
| nook-smart-home | Preferences at /app/data/smart-home |
| ./backups | Host bind mount for SQL backup files |

Actual named volume names may have a Compose project prefix. Use docker volume ls and docker inspect to identify them; do not delete them. The repository base Compose is managed by release. Store machine-specific settings in .env or docker-compose.override.yml.

## First checks when something breaks

Run these in PowerShell on the home server, from the configured deployment directory:

```powershell
docker ps -a --filter name=nook
docker logs --tail 100 nook
docker logs --tail 100 nook-db
docker inspect nook --format '{{.Config.Image}}'
docker compose port nook 8080
```

Use the reported host port to check health, e.g.:

```powershell
Invoke-RestMethod http://127.0.0.1:8080/health
docker logs --since 15m nook 2>&1 | Select-String 'error|fail|exception|401|503'
```

Don't paste unredacted logs or docker inspect output containing environment values into a public issue.

| Problem | Investigation |
|---|---|
| Changes not visible | Check commit in target branch, release run, publish job, deploy job, running image ID, browser cache/service worker |
| Pipeline stuck | Check self-hosted runner availability, Docker access, NOOK_DEPLOY_PATH |
| Migration failed | Read migration log; check current DB, applied history, snapshot; do not repeatedly restart |
| Health 503 | Inspect SQL logs, connection settings, readiness and network |
| Health OK, one feature fails | Inspect exact endpoint/response and corresponding integration/service |
| Receipt 401/429 | Inspect server logs for upstream OpenAI credentials/quota/rate limit; don't assume all 401s mean browser auth |
| Mobile shows empty lists | Verify configured API URL, device connectivity, CORS origin and actual HTTP response |
| Android push 502/503 | Inspect Firebase project setting, readable credential mount and upstream response; no credential disclosure |
| TV/AC unavailable | Check entity availability in Home Assistant first; confirm HA base URL/token/allowlist |
| UI still stale | Check service-worker update; preserve/sync offline shopping before clearing storage |

## Manual deployment

Prefer the active script with the same private deployment directory used by GitHub Actions. If you deliberately need to run it manually from a checked-out revision:

```powershell
$deployPath = '<ACTUAL-PRIVATE-DEPLOYMENT-DIRECTORY>'
./scripts/prepare-deploy-compose.ps1 -DeployPath $deployPath -RepositoryCompose (Join-Path (Get-Location) 'docker-compose.yml')
./scripts/deploy-home.ps1 -DeployPath $deployPath
```

This pulls the latest published image, not the working directory source. Verify the desired image before invoking it. Do not start a parallel deployment while the release job is running.

## Backups (recommended procedure; verify on your server)

Each deployment backs up the database by itself. Those files are on the same machine, so regularly copy them elsewhere, and separately copy plant images, smart-home data and private configuration. The older deploy/backup.ps1 creates a timestamped SQL backup with CHECKSUM and verifies it, but checks a host path relative to the script directory; confirm it matches the actual Compose backup bind mount before using it. The SQL backup does not include plant images or local preferences. A running volume copy is not a substitute for a consistent SQL backup.

Example from the deployment directory, using the existing SQL container's password environment inside the container:

```powershell
$stamp = Get-Date -Format yyyyMMdd-HHmmss
$sql = "BACKUP DATABASE [Nook] TO DISK = N'/var/opt/mssql/backup/Nook-$stamp.bak' WITH CHECKSUM, INIT;"
docker exec -e "SQL_QUERY=$sql" nook-db bash -lc '/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -Q "$SQL_QUERY"'
if ($LASTEXITCODE -ne 0) { throw 'Backup failed' }
$sql = "RESTORE VERIFYONLY FROM DISK = N'/var/opt/mssql/backup/Nook-$stamp.bak' WITH CHECKSUM;"
docker exec -e "SQL_QUERY=$sql" nook-db bash -lc '/opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -C -b -Q "$SQL_QUERY"'
if ($LASTEXITCODE -ne 0) { throw 'Backup verification failed' }
Get-ChildItem ./backups
```

Check the actual file exists and copy it to a protected separate device. Encrypt/protect backups since they contain personal household data. VERIFYONLY is not a full restore test. Practice restoring a copy to an isolated SQL instance using RESTORE FILELISTONLY to determine logical names and RESTORE DATABASE with MOVE to isolated paths. Never use WITH REPLACE on the live database as a casual troubleshooting step.

## An owner is locked out

Another owner can create a reset code under Settings → Household and account → Manage → Forgot password. If there is no other owner, run on the home server:

```powershell
docker exec nook dotnet Nook.Api.dll --reset-password <username>
```

It prints a single-use code, valid for 24 hours. Open Nook, choose *I have a code* and set a new password. Without a username it lists the existing usernames.

## Stop using the SQL administrator account

Run once on the home server, from a checkout of this repository, then redeploy or run `docker compose up -d nook` in the deployment folder:

```powershell
./scripts/create-app-login.ps1 -DeployPath 'C:\path\to\nook'
```

It creates the `nook_app` SQL login, which owns only the Nook database, and writes SQL_APP_USER and SQL_APP_PASSWORD to .env. Until then Nook connects as `sa`. Keep SQL_SA_PASSWORD: the SQL container and the backups use it. Run it again to change the app password.

## Rollback decision

1. Identify the last known working image tag and database migration state.
2. Take a new verified backup of the current data before attempting recovery.
3. If no incompatible schema migration occurred, deploy the known-good image tag using a temporary local override; validate compatibility, health and key workflows.
4. If schema/data changed incompatibly, test recovery from a known-good backup in isolation first. Restoring a prior database can discard newer household writes. Plan downtime and choose recovery deliberately.
5. Check browser app-shell refresh and actual feature data; document the incident.

Never use docker compose down -v, docker volume prune, or an unreviewed migration Down against production as a generic fix. Avoid force-pushing main or develop.
