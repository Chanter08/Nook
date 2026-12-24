# Nook dashboard redesign preview

This branch is a frontend-only first phase. It retains existing navigation icons, destinations and order; shopping preview and recipe/meal links; the interactive weekly meal planner, including auto plan, duty/leave and waste markers, moving and removing meals; all existing household attention categories and upcoming calendar events. It uses actual data and existing endpoints, including direct completion of due chores, with no fabricated progress.

> Home and Meals have been simplified since this was written; see the [feature guide](handbook/03-features.md).

Home: small shared emerald N wordmark and existing profile/theme actions, notification settings shortcut, greeting with a decorative house and plant using the existing icon library, four compact quick actions, today/overdue briefing, seven-day meal coverage, next meal, future attention and full planner. Desktop uses two columns above the full-width planner. The other screens retain their current layouts; bottom navigation keeps all six icons and routes. Light/dark palette is scoped to the dashboard.

## Preview without deploying a second backend
On a machine with a clone of Nook and Node 22, check out feature/ui-redesign (or use a separate git worktree), install dependencies with npm ci, then in PowerShell:
```powershell
$env:NOOK_PREVIEW_API = "http://localhost:8080"
npm run dev -- --host 127.0.0.1
```
Replace the origin with the actual reachable Nook backend address, including its host port; use the existing trusted HTTPS Tailscale origin if previewing from a different machine. Open the Vite URL printed in the terminal. Do not expose this development server publicly. The preview shares live household data; actions can change real records. No second database or API container is necessary. A CI-built dist artifact is also available for inspection; it needs the same-origin API proxy to operate. No production deployment until reviewed.

## Review checklist
- Compare 320/390 px mobile, tablet, desktop and dark theme; ensure all six bottom tabs are reachable and no horizontal page overflow.
- Confirm quick shopping preview, chores, profile, theme and notification settings.
- Verify today's overdue/due chores, completed recurring chores, events and waste marker; verify calendar or household API failures show partial-state warnings.
- Verify upcoming meal links, multiple recipes, planner controls, week progress, shopping offline preview, maintenance/finance/utilities access and all existing routes.
- Android uses the live web UI, so the shared frontend will appear there once deployed. Native push remains separate. Current Android builds inject a header mark only when the h1 equals Nook; the new greeting h1 avoids duplicate logos. No Android APK changes needed.
