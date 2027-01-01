# 06 — Integrations, configuration and security

[Home](../../README.md) · [Operations](05-operations.md)

## Configuration mental model

ASP.NET configuration uses colon-separated keys in code and double underscores in environment variables. Compose maps private .env values into the container. For example HA_BASE_URL becomes HomeAssistant__BaseUrl, read by C# as HomeAssistant:BaseUrl. The private .env is not a frontend file. VITE_ variables are compiled into the client and must never carry secrets.

| .env / setting | Server key | Purpose |
|---|---|---|
| NOOK_PORT | Compose host port | Browser access to Nook |
| NOOK_PASSWORD | Auth:Password | Shared password until a household is set up; ignored afterwards |
| SQL_SA_PASSWORD | MSSQL_SA_PASSWORD | SQL administrator: container setup, backups, and the app until the next two are set |
| SQL_APP_USER, SQL_APP_PASSWORD | ConnectionStrings:NookDb | Limited login for the app, written by scripts/create-app-login.ps1 |
| HA_BASE_URL | HomeAssistant:BaseUrl | HA server URL |
| HA_ACCESS_TOKEN | HomeAssistant:AccessToken | HA long-lived token |
| HA_ALLOWED_ENTITIES | HomeAssistant:AllowedEntities | Approved entities |
| HA_AIRFLOW_ENTITIES | HomeAssistant:AirflowEntities | Fixed louvre mappings |
| HA_ANDROID_TV_REMOTES | HomeAssistant:AndroidTvRemotes | TV remote mappings |
| HA_SYNC_BOXES | HomeAssistant:SyncBoxes | HDMI sync-box mappings |
| WEB_PUSH_PUBLIC_KEY | WebPush:PublicKey | Browser subscription key |
| WEB_PUSH_PRIVATE_KEY | WebPush:PrivateKey | Server signing key |
| WEB_PUSH_SUBJECT | WebPush:Subject | VAPID contact |
| GOOGLE_CALENDAR_ICAL_URL | GoogleCalendar:IcalUrl | Private read-only calendar feed |
| SPOONACULAR_RAPID_API_KEY | Spoonacular:RapidApiKey | Legacy provider credential |
| SPOONACULAR_RAPID_API_HOST | Spoonacular:RapidApiHost | Legacy provider host |
| OPENAI_API_KEY | OpenAI:ApiKey | Receipt/plant analysis |
| Compose model settings | OpenAI:ReceiptModel, OpenAI:PlantModel | Both set to gpt-5.4-mini by base Compose |
| Local override | Firebase:ProjectId | Android native push project |
| Local override | GOOGLE_APPLICATION_CREDENTIALS | Credential file path inside container |

A setting's existence does not prove a feature currently uses it: some recipe adapters are retained for compatibility. Source provider toggles use RecipeDiscovery:Providers:<id>:Enabled (false disables). VITE_API_URL and NOOK_PREVIEW_API affect frontend API routing, not backend credentials. See actual compose and Program.cs for exact mappings.

## Home Assistant

Nook sends REST calls through HomeAssistantClient. When both containers are on Windows Docker Desktop, HA_BASE_URL can be http://host.docker.internal:8123; localhost inside Nook would point back to Nook itself. Create a dedicated least-privilege HA user/token where feasible and copy actual entity IDs from HA Developer Tools → States. Do not invent entity IDs or device capabilities. Follow [smart-home.md](../smart-home.md) for precise climate, remote and sync-box mapping syntax. Use an allowlist, and confirm state on the HA side. Reloading an integration and switching a device off/on are different actions.

## Recipe discovery

The newer shared discovery catalogue uses fixed public sources, per-source caching and provider-specific mapping. No arbitrary user-supplied server fetch URL. Providers can fail independently, so inspect unavailable source indicators rather than interpreting a blank list as proof no recipes exist. Respect licence, attribution, source links and importability. The separately registered legacy Spoonacular client requires RapidAPI configuration when resolved; do not assume it powers the unified discovery screen.

## Calendar

Configure a private iCal URL. Nook reads calendar events, it does not update Google Calendar. Treat the URL as a bearer secret; anyone with it may be able to read events. If upcoming dates are wrong, compare raw feed event dates/time zones with CalendarService and UI markers.

## AI receipt and plant analysis

The image is sent to the configured AI service from the server; do not send unrelated private documents or expose the key in the browser. Review model output; it is not trusted accounting data or a definitive plant diagnosis. Receipt scan errors can arise from model access, image format/size, quota, upstream rate limits, credentials or network. A scan is not an import. Check response and logs, then validate actual database records before repeating an import.

## Weather

MaltaWeatherService calls Open-Meteo forecast and archive endpoints, using memory caching. Weather data helps advise care; the actual balcony microclimate and soil conditions differ. If historical/forecast data is unavailable, inspect upstream connectivity rather than silently inventing rainfall.

## Browser push and Firebase

Browser push needs HTTPS (or localhost), service-worker registration, browser permission and VAPID keys. Use [web push setup](../web-push-setup.md). The worker uses Europe/Malta for scheduling and tracks delivery keys. Test per subscription, not by broadcasting repeated reminders to real household devices.

Android native sender uses Firebase Admin credentials from application default credentials plus Firebase:ProjectId. The active deployment scripts expect, when present, C:/NookSecrets/firebase-service-account.json on the Windows host, bind-mounted read-only at /run/secrets/firebase.json with GOOGLE_APPLICATION_CREDENTIALS set to that path. Never commit the JSON. If the local override already exists, prepare-deploy preserves it; inspect and correct it rather than assuming it will regenerate automatically.

## Security model and limitations

Set up a household (Settings → Set up your household) to give everyone their own login. Passwords are stored with the ASP.NET Core password hasher. Each signed-in device has its own session, kept in an HttpOnly cookie (the Capacitor app keeps a token) and renewed with use; it ends after 180 days without use, on sign-out, or when the person is removed. Changing a password signs out the other devices. Sign-in, codes and password changes share a limit of 10 attempts a minute.

Before a household exists, NOOK_PASSWORD in .env can require one shared password; it is then also needed to set up the household, and is ignored afterwards. Without it the API is open to everyone who can reach it, so set up the household soon: whoever does it first becomes the owner.

/health, plant photo files and the push routes that carry their own device token stay reachable without signing in. The separate native iOS branch has no sign-in screen yet, so it stops working once sign-in is required. The installed Android app shows the web sign-in, and phones already registered for reminders keep them, but it does not send the session when registering, so enabling reminders on another Android phone fails until the app is updated. Those older Android registrations are also not linked to a person: use *Disable* on the phone before removing its owner. CORS is not authentication. Keep the service on a trusted LAN/Tailscale network with appropriate ACLs/firewall; do not expose SQL publicly. Avoid public reverse proxy access without proper authentication and authorization. Private-network access alone does not establish per-user isolation.

Because household data, device controls and credentials are sensitive, keep secret configuration and backups off Git, restrict Docker/admin access, rotate leaked tokens, and never output rendered Compose configuration or full environment in public logs. Review security boundaries before adding new public endpoints, uploads, arbitrary URLs or device commands.
