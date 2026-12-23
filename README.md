# Nook

Nook is a private household management application: recipes, meal planning, shopping, pantry inventory, cooking history, chores, calendar, plants, home maintenance, finances, utilities and smart-home controls in one place.

This README is the starting point for anyone who wants to **understand, run, maintain or extend Nook**. You do not need to know React before reading it.

## Start here

| If you want to… | Read |
|---|---|
| Understand the whole system in 10 minutes | [Architecture and code map](docs/handbook/01-architecture.md) |
| Run a fresh copy on your computer | [Local development](docs/handbook/02-local-development.md) |
| Find and change a feature | [Feature guide](docs/handbook/03-features.md) |
| Understand HTTP requests and SQL tables | [API and database](docs/handbook/04-api-and-data.md) |
| Deploy, recover or debug the home server | [Operations runbook](docs/handbook/05-operations.md) |
| Learn the integrations and their configuration | [Integrations and security](docs/handbook/06-integrations.md) |
| Make a change safely, with tests and a PR | [Contributor walkthrough](docs/handbook/07-contributing.md) |
| Build or troubleshoot the native Android and iOS clients | [Mobile development](docs/handbook/08-mobile.md) |

## What actually runs?

```mermaid
flowchart LR
  Browser["Browser / installed PWA / mobile client"] --> API["Nook ASP.NET Core API"]
  API --> SQL["SQL Server"]
  API --> HA["Home Assistant"]
  API --> External["Calendar, recipe sources, weather, AI"]
  API --> Push["Web Push / Firebase"]
```

The browser is the user interface. The API is a C# program responsible for business rules and storage. SQL Server is the long-lived household database. Docker packages the application and its database as separate containers. In production the API also serves the built React files.

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 |
| Backend | ASP.NET Core Minimal APIs, .NET 9 |
| Database | SQL Server 2022 Express, EF Core 9 |
| Mobile | Capacitor iOS wrapper on main; separate Kotlin/Compose Android and Swift iOS branches |
| Delivery | GitHub Actions, GHCR, Docker Compose, Windows self-hosted runner |

## Quick local setup

Use Node.js 22 (a current 22.x patch), .NET 9 SDK, Git, and Docker with Compose. Run commands from the repository root in PowerShell unless stated otherwise. The detailed setup explains how to isolate local SQL from the household server.

```powershell
git clone https://github.com/Chanter08/Nook.git
cd Nook
git switch develop
npm ci
dotnet tool restore
```

Next follow the [local development guide](docs/handbook/02-local-development.md) to start a **separate local database**, configure the API, apply migrations, then run Vite. Never point development tools at production unless you deliberately intend to administer it.

## Important boundaries

- Nook is designed for trusted private network access. Once a household is set up, everyone signs in with their own login; before that an optional shared password (`NOOK_PASSWORD`) protects the API. Do not expose Nook directly to the public internet either way.
- Never commit .env files, connection strings with real passwords, AI keys, private calendar URLs, Home Assistant tokens or Firebase credentials.
- Do not delete production Docker volumes to fix an application problem.
- The active release workflow deploys on a push to main; documentation-only changes can also trigger it.
- A successful build, published image and healthy deployment are three different things.

## Existing feature specifications

The [feature guide](docs/handbook/03-features.md) links to the existing detailed design and acceptance notes. They are retained as historical context. Where an older document describes earlier behavior, follow the current code and newer feature documents.

## Handbook maintenance

This handbook was initially checked against main/develop commit `44c01007c7542e06b2c686de94f568f7923a1262` (17 December 2026). It covers the shared web/backend code; mobile guide also checks the separate branch build configurations; it is not a certification of the live server or platform parity. Update the relevant handbook section in the same PR whenever behavior, routes, configuration, deployment or data storage changes. Examples use fictitious values.
