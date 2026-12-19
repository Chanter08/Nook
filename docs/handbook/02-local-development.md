# 02 — Run Nook locally from scratch (Windows / PowerShell)

[Home](../../README.md) · [Architecture](01-architecture.md)

## Prerequisites

Install Git, Node.js 22 (current patch in the 22.x line), .NET 9 SDK, Docker Desktop with Linux containers and Compose. Visual Studio or VS Code is optional. Verify tools:

```powershell
git --version
node --version
npm --version
dotnet --list-sdks
docker version
docker compose version
```

A different .NET SDK installed alongside 9 is fine, but the project targets net9.0. Use the versions pinned by CI until the project is deliberately upgraded. Vite requires a sufficiently recent Node patch; do not assume every Node 22 build is supported.

## 1. Clone and restore

```powershell
git clone https://github.com/Chanter08/Nook.git
cd Nook
git switch develop
git pull --ff-only
npm ci
dotnet tool restore
dotnet restore server/Nook.Api/Nook.Api.csproj
```

npm ci installs exactly the lockfile versions; dotnet tool restore installs the repository's local EF CLI (9.0.19).

## 2. Create an isolated development SQL Server

Do not start the tracked production Compose file for local development: it uses the production container names and published application image. The following is an illustrative dedicated SQL Server on localhost port 14333, using a distinct container and named volume. Substitute a strong, unique **development-only** password and don't reuse production credentials.

```powershell
$devPassword = '<YOUR-STRONG-DEV-ONLY-PASSWORD>'
docker volume create nook-dev-sql
docker run -d --name nook-dev-db -p 127.0.0.1:14333:1433 -e ACCEPT_EULA=Y -e MSSQL_PID=Express -e "MSSQL_SA_PASSWORD=$devPassword" -v nook-dev-sql:/var/opt/mssql mcr.microsoft.com/mssql/server:2022-latest
docker logs --tail 50 nook-dev-db
```

Wait until SQL reports that it is ready for client connections. Next time use docker start nook-dev-db, not docker run again. Docker inspect exposes container environment to authorized Docker users; use this only for private development. Avoid putting real production credentials on a command line.

## 3. Configure the API

The checked-in appsettings files contain logging configuration, not a ready-to-use database connection string. Use the project's UserSecretsId via the CLI:

```powershell
dotnet user-secrets set "ConnectionStrings:NookDb" "Server=localhost,14333;Database=NookDev;User Id=sa;Password=$devPassword;Encrypt=True;TrustServerCertificate=True" --project server/Nook.Api/Nook.Api.csproj
```

Use a dev-only password without connection-string delimiter characters for this example. User secrets are local developer storage, not encrypted vault storage. For a production environment, use the private Compose configuration instead. The development database does not need to contain real household records.

Apply schema/data migrations before starting the API:

```powershell
dotnet run --project server/Nook.Api/Nook.Api.csproj --launch-profile http -- --migrate
```

The command exits after migrations. The normal application does not automatically run this step. If SQL fails to connect, verify port, password, SQL readiness and database name. Do not delete the volume as a first response.

## 4. Run both halves

Terminal A (repository root):

```powershell
dotnet run --project server/Nook.Api/Nook.Api.csproj --launch-profile http
```

Terminal B:

```powershell
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). Test the API independently:

```powershell
Invoke-RestMethod http://localhost:5030/health
Invoke-RestMethod http://localhost:5030/api/recipes
```

The health response should be status healthy. Vite proxies /api, /health and /images to localhost:5030 by default. If you choose a different API port, set NOOK_PREVIEW_API before starting Vite. VITE_API_URL is an alternative build-time client base URL, normally unnecessary with the proxy. Rebuild a packaged client when changing its build-time URL.

## 5. Optional features

Core database features can be developed independently of Home Assistant and AI. Use separate test credentials for integrations when required. For each configuration key and failure symptom, see [integrations](06-integrations.md). Avoid registering development reminders against real household devices.

## Debugging from Visual Studio

Open server/Nook.Api/Nook.Api.csproj as a project; choose the http launch profile and start debugging. Put a breakpoint in the endpoint or service, launch Vite separately, then perform the action in the browser. Inspect parameters, EF queries, exception stack and the response. Frontend breakpoints are available in browser DevTools or a JavaScript debugger.

## Build and tests

```powershell
npm run build
npm run lint
node --experimental-strip-types --test tests/*.test.mjs
dotnet test server/Nook.Api.Tests/Nook.Api.Tests.csproj -c Release
dotnet run --project server/Nook.Api/Nook.Api.csproj -- --verify-migrations
```

The verification mode compares EF metadata; it does not connect to SQL or apply migrations. The live recipe smoke test is optional/network-dependent; see CI for its flag. Do not assume lint and every test are enforced by the current CI filters.

## Common startup errors

| Symptom | First action |
|---|---|
| npm engine error | Check Node patch and repository requirements |
| /health returns 503 | Check SQL connection, container logs and credentials |
| API works but Vite fails | Inspect proxy and VITE_API_URL; restart Vite after changing environment |
| Table not found | Run migrations against the intended dev database |
| HTTP 401 from external service | Inspect API logs and correct the corresponding integration credentials |
| Page not changing | Confirm URL is the local Vite server, not deployed Nook |
| Recipe search or plant analysis unavailable | Check relevant optional provider configuration |

Stop development with Ctrl+C in both terminals and docker stop nook-dev-db. The named dev volume retains data. Only remove it if you intentionally want to erase the local database. Never apply these cleanup steps to nook-db.
