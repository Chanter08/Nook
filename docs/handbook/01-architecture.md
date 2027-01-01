# 01 — Architecture: understand Nook before changing it

[Home](../../README.md) · [Next: local development](02-local-development.md)

## Mental model for a .NET developer

Think of Nook as a single application with a JavaScript presentation layer and a C# server. It is not a collection of independently deployed microservices. An endpoint is roughly the HTTP entry point you would recognize in a controller-based API, except Minimal APIs register handlers directly. A React component is a reusable view; a hook is reusable stateful logic, not a C# service. A TypeScript type describes the expected shape of data on the client; it does not validate JSON at runtime. A DTO is the contract crossing the HTTP boundary; an EF model is the persisted representation.

```mermaid
flowchart TD
  Main["src/main.tsx"] --> App["src/App.tsx: routes"]
  App --> Pages["src/pages: screens"]
  Pages --> Components["src/components + hooks"]
  Components --> Client["src/api modules / client.ts"]
  Client --> Endpoints["server/Nook.Api/Endpoints"]
  Endpoints --> Services["Services / business rules"]
  Endpoints --> EF["NookDbContext"]
  Services --> EF
  EF --> DB[("SQL Server")]
  Services --> External["External HTTP services"]
```

Not every request traverses every box. Simple endpoints query EF directly; complex features delegate to services. Plants use some direct SQL instead of the usual DbSet pattern. Utility calculations are primarily client-side. Smart-home commands go to Home Assistant rather than SQL.

## Repository map

| Path | Responsibility |
|---|---|
| src/main.tsx, App.tsx | Application entry and route declarations |
| src/pages/ | Top-level page components; start here to locate a screen |
| src/components/ | Reusable views, modals, controls and feature UI |
| src/hooks/ | Shared data loading, polling or state coordination |
| src/api/ | TypeScript wrappers around HTTP endpoints |
| src/api/client.ts | Common URL construction, JSON requests and ApiError |
| src/types/ | Client-side data contracts |
| src/lib/ | Calculations, matching/display helpers, local persistence |
| src/index.css, App.css | Global style and layout |
| public/push-sw.js | Browser service worker, push and offline shell |
| vite.config.ts | Build configuration, dev proxy, offline shell generation |
| server/Nook.Api/Program.cs | DI, startup, endpoint registration, maintenance modes |
| server/Nook.Api/Endpoints/ | HTTP routes, validation and response mapping |
| server/Nook.Api/Services/ | Business logic and integration orchestration |
| server/Nook.Api/Models/ | Persistent model classes |
| server/Nook.Api/DTOs/ | Request/response shapes |
| server/Nook.Api/Data/NookDbContext.cs | EF mapping, precision, indexes and relationships |
| server/Nook.Api/Data/Migrations/ | Schema changes and older recipe data changes (new recipes use [recipe files](../../recipes/README.md)) |
| server/Nook.Api/Integrations/ | Recipe provider adapters and provider-specific contracts |
| server/Nook.Api.Tests/ | .NET regression and integration-style tests |
| tests/ | Node and PowerShell tests |
| ios/ | Capacitor iOS wrapper |
| .github/workflows/ | CI, release, PR checks and UI preview |
| scripts/ | Current home deployment scripts |
| deploy/ | Earlier manual backup/deployment scripts |
| docs/ | Feature-level design notes and image/source credits |

## Startup and dependency injection

Open Program.cs first on the backend. It creates the WebApplication builder, registers HTTP clients, memory caching, EF SQL Server, services and hosted workers. Scoped services generally live for one request (or explicitly created worker scope). Singletons are shared, so do not inject a request-scoped DbContext into them directly. The workers create scopes for their database operations.

The normal application serves static assets, maps endpoints, exposes GET /health and falls back to index.html for client-side routes. This is why refreshing a route such as /pantry works. Maintenance arguments --migrate, --verify-migrations and --verify-dinner-slots exit before normal HTTP hosting.

## How a request travels: loading shopping

```mermaid
sequenceDiagram
  participant U as Shopping page
  participant H as useShoppingList
  participant A as src/api/shopping.ts
  participant E as ShoppingEndpoints
  participant S as ShoppingService
  participant D as SQL Server
  U->>H: Load shopping data
  H->>A: Request list
  A->>E: GET /api/shopping
  E->>S: Get list
  S->>D: Query persisted data
  D-->>S: Rows
  S-->>E: Response
  E-->>A: JSON
  A-->>H: Parsed object
  H-->>U: Update visible state
```

This diagram illustrates the responsibilities; inspect the actual hook and service when modifying their behavior. The frontend calls apiRequest in client.ts, which prefixes VITE_API_URL when set, otherwise uses same-origin URLs. It throws ApiError on HTTP failure and handles 204 without JSON. Requests with ordinary bodies receive application/json; multipart FormData is left for the browser to encode.

## Development versus production

| | Local | Production |
|---|---|---|
| UI | Vite dev server, normally 5173 | Static files in API wwwroot |
| API | .NET launch profile, HTTP 5030 | Docker internal 8080 |
| Proxy | Vite forwards /api, /health, /images | Same-origin, no Vite server |
| Database | Dedicated local SQL instance | nook-db container |
| Frontend changes | Hot reload | New image/build |
| Secrets | .NET user-secrets / environment | Private .env and Compose override |

## Where state lives

- SQL: household records, recipes, meals, pantry, chores, subscriptions and expenses.
- Browser storage: offline shopping data, the signed-in person's own fitness log and some local utility assumptions; not a shared database.
- Application memory: recipe source and weather caches; may be lost on restart.
- Mounted files: plant photos and smart-home preferences; separate from SQL backups.
- Home Assistant: physical-device state. A successful command is not proof of actuation.

## Before editing

Find a screen in App.tsx; follow its imports to the API wrapper, search for the matching route in Endpoints, then read the service/model and relevant tests. If the data is wrong before reaching the browser, changing CSS or component state won't solve it. If the HTTP response is correct but the UI is wrong, don't change SQL merely to compensate.
