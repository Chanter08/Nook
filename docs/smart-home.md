# Smart Home (phase 1)

## How the screen works
Each device is one short card: name, state, power, and its most used control. Everything else is behind **All controls** (ACs) or **Open remote** (TV, with channels, numbers and colour buttons folded away). An AC that stops responding shrinks to one line with **Reconnect**. Home shows the AC in use with the same power and temperature buttons.

- Temperature taps add up for 0.7 seconds and are sent as one change.
- Each AC waits only for its own command; the others stay usable. Errors appear on the card they belong to.
- Power on resumes the mode the AC last ran in, remembered per browser. If that isn't known, Nook asks for a mode instead of guessing.

UI: pages/SmartHome.tsx, components/smartHome, hooks/useSmartHome.ts, lib/climate.ts.

Nook uses the Home Assistant REST API. It does not store Midea credentials or contact Midea directly.

## Setup on Windows Docker Desktop
Keep your existing Home Assistant container running on port 8123. Create a long-lived access token in Home Assistant, preferably from a dedicated non-admin account if that account has permission to control your climate entity. Keep Nook behind your trusted LAN/Tailscale; Nook's existing API is not user-authenticated. Never publicly expose either service.

The tracked base Compose already contains these Home Assistant environment mappings. Put machine-specific settings in the existing .env or docker-compose.override.yml, not the managed base file:
```yaml
      HomeAssistant__BaseUrl: "${HA_BASE_URL:-}"
      HomeAssistant__AccessToken: "${HA_ACCESS_TOKEN:-}"
      HomeAssistant__AllowedEntities: "${HA_ALLOWED_ENTITIES:-}"
```
In the existing .env file add (do not commit it):
```dotenv
HA_BASE_URL=http://host.docker.internal:8123
HA_ACCESS_TOKEN=YOUR_PRIVATE_TOKEN
HA_ALLOWED_ENTITIES=climate.YOUR_ACTUAL_ENTITY_ID
```
Use Developer tools > States in Home Assistant, filter climate., and copy the exact entity ID. Multiple IDs can be separated by commas. If you leave the list empty, devices are discovered but not controllable. If Home Assistant runs on another machine, replace the URL with that trusted local address. Never include a path or credentials in the URL. Prefer HTTPS when crossing an untrusted network; the default URL is for the same Windows host.

After the release image is available, docker compose pull nook; docker compose up -d --no-deps nook. Open /smart-home from the Nook home page. No migration or APK rebuild. Dashboard card appears when configured. The page polls every 10 seconds when visible; the dashboard summary every 30 seconds. Controls use HA reported modes and limits, and never queue offline commands. No arbitrary service calls, light/switch/lock controls or automations in phase 1. Discovery returns climate metadata only. Commands validate entity allowlist and current capabilities; the app's custom header guards against simple cross-site submissions, but is not user authentication.

Check actual device state in Home Assistant after commands. A successful service call means accepted by HA, not guaranteed physical actuation. Rotate the token from HA if exposed. If disabled, remove the token and recreate Nook.

### Swing controls
Nook reads the climate entity's advertised `swing_modes` and `swing_horizontal_modes`. Combined swing uses `climate.set_swing_mode`; independent horizontal swing uses `climate.set_swing_horizontal_mode`. Only advertised choices are shown and accepted, with state confirmation after a command. Controls are disabled while off, unavailable or unapproved. No swing controls appear if the integration exposes no supported modes.

### Fixed airflow positions
Midea exposes fixed up/down and left/right louvre angles as separate `select` entities (when the model supports them). In Home Assistant, open the AC device and locate its actual vertical/horizontal airflow select entity IDs. Associate them explicitly in the server's .env file, for example:

```dotenv
HA_AIRFLOW_ENTITIES=climate.bedroom|vertical|select.bedroom_airflow_vertical;climate.bedroom|horizontal|select.bedroom_airflow_horizontal
```

Replace the illustrative IDs with the actual IDs. Either axis can be omitted. The climate entity must be in HA_ALLOWED_ENTITIES. Recreate Nook to apply configuration. Nook reads each select's actual options, only sends a configured select's advertised option via select.select_option, and confirms the reported state before success. It does not invent degrees or assume the positions are ordered physically. No additional token is required.

### LG webOS television remote
Pair the TV with Home Assistant's LG webOS TV integration (not LG ThinQ). Find its actual media_player entity ID in Developer tools > States and append it to the existing comma-separated HA_ALLOWED_ENTITIES value, preserving climate IDs. Example: HA_ALLOWED_ENTITIES=climate.bedroom,media_player.living_room_tv. Only add the intended LG webOS TV. Recreate Nook. TV entities with device_class tv are discoverable read-only before approval; explicitly approved media players can also be displayed if the integration omits the class. Remote commands use a fixed list of documented webostv.button values and media_player power/source/volume services. Sources and absolute volume depend on reported capabilities. Power-on is a request to HA: configure the webOS turn-on trigger with Wake-on-LAN or HDMI-CEC separately; otherwise use the physical remote. Hold an arrow, volume or channel button to repeat it. Each repeat waits for the previous one to be answered, at most one is ever under way, and repeats stop on release, when the finger slides off, when Nook is hidden or loses focus, when the remote closes, when a press fails, when an answer takes longer than 1.5 seconds, and after 15 seconds at most. A repeat still under way at release is withdrawn, but the TV may already have received that one. No other button repeats. Up to three quick taps wait their turn and are dropped if the TV is slow or Nook is hidden. Nothing is retried, and service acceptance is not physical confirmation. The logic is in src/lib/remoteKeys.ts and components/smartHome/RemoteButton.tsx. See https://www.home-assistant.io/integrations/webostv/ .

### Govee Sync Box
Use the Govee integration in Home Assistant. Locate the exact HDMI source select entity and the main device light or power switch (not the DreamView switch). Nook discovers HDMI selectors read-only by their name; approve the exact pair in .env:

```dotenv
HA_SYNC_BOXES=select.smart_ai_sync_box_hdmi_source|light.smart_ai_sync_box
```

These IDs are examples, not defaults. Omit the pipe and power entity for HDMI-only operation. Multiple pairs can be separated by semicolons. Recreate Nook. The HDMI buttons use the reported options, and power uses the configured light or switch. Govee may control lighting power rather than the HDMI hardware's standby state; verify physical behavior. Source and power availability are independent; service acceptance is not physical confirmation. No new Govee token is needed in Nook.

### Persistent local Docker configuration
The release workflow replaces only docker-compose.yml with the tracked base. Keep custom mounts and per-machine environment settings in D:\Nook\docker-compose.override.yml; .env and the override are never overwritten. The deploy workflow creates this override once if it finds C:\NookSecrets\firebase-service-account.json and no override exists, taking only the project ID from the key and mounting the original file read-only. An existing override is preserved and validated. Both migration and deployment use the same pair of Compose files, then verify the Firebase mount and /health. The old local deploy.ps1 is left unchanged but the automatic workflow now uses the tracked deployment script. For manual deployment explicitly use `docker compose -f docker-compose.yml -f docker-compose.override.yml up -d --no-deps nook` when the override exists. Never copy or commit the service-account JSON.

### HDMI input customization
Use Edit inputs on the Sync Box card to set names and icons. Original Home Assistant source values remain unchanged. Preferences are shared across clients, stored per source entity in the nook-smart-home named volume, separate from the SQL database. Include that volume when backing up Nook. No new environment variable or database migration is required. Reset an input to its original name and cable icon from the editor.

### AC integration reload
Use Reconnect (on the card of an AC that is not responding, or under All controls) to request Home Assistant's homeassistant.reload_config_entry action. Nook resolves the config entry from the approved climate entity through Home Assistant's template API, then sends only the resolved entry ID. This also works for an approved climate entity missing from the states list during a failed setup. The configured Home Assistant token must belong to an administrator to reload integration entries. There is a 60-second cooldown per entry and a 45-second service timeout; a successful response is not proof the AC recovered. Normal state polling continues afterward. No new environment variables. This cannot repair a changed IP address or a disconnected Wi-Fi module.

### Airflow controls
The Airflow row under All controls opens a compact bottom-sheet modal on phones and a centered dialog on desktop. The supplied SmartHome screenshot is the reference: Fan Direction contains two pill-shaped automatic swing buttons, followed by Custom Direction with five circular louver icons per available axis. Off is a separate small control when advertised by Home Assistant; no missing positions are invented. The active ray is emphasized within each louver icon. Combined swing modes preserve the other axis; unsupported transitions are disabled, and unknown swing modes use the original explicit mode buttons. Fixed angle selection is disabled while automatic swing is active on its axis. Exact Home Assistant option strings are retained; unknown positions retain text labels. Selected buttons are green, unavailable positions cannot be sent, and the dialog remains open during command confirmation. No Home Assistant configuration changes are required.

### TV inputs and apps
Change input on the TV card, or Inputs & Apps in the remote, opens a searchable icon grid in a bottom sheet on mobile or centered dialog on desktop. Inputs and consoles are grouped separately from apps. Known services use bundled icon marks; unrecognized names use generic icons and remain selectable. Exact source names reported by Home Assistant are sent unchanged. The green highlight represents the reported active source, not a guessed selection. No network icon downloads, new configuration, or backend changes are needed.

### Combined LG and Android TV remote
Pair the Xiaomi Mi Box using Home Assistant's Android TV Remote integration (ADB is not required). In Developer tools > States, find the actual LG `media_player` and Mi Box `remote` entity IDs. Keep the LG TV in `HA_ALLOWED_ENTITIES` and add a separate binding in the existing server `.env`:

```dotenv
HA_ANDROID_TV_REMOTES=media_player.living_room_tv|remote.mi_box
```

Replace both IDs with the actual IDs. If the Mi Box's companion media_player is also displayed as a separate TV card, optionally append its exact ID as a third field (e.g. `|media_player.mi_box`). Multiple TV bindings can be separated by semicolons. Do not approve the Mi Box media player as a standalone LG TV. Recreate Nook after updating `.env`. The existing TV card will show TV / Mi Box mode buttons; navigation, Home, Back, Settings, Play and Pause go to the selected device, while TV power, volume, channels and inputs remain on the LG. The Mi Box has a separate power button; HDMI input switching remains manual. Only fixed Android key commands are accepted and the server chooses the configured remote, never a client-supplied target. Android TV may stop responding in sleep; wake is not guaranteed. See https://www.home-assistant.io/integrations/androidtv_remote/ .

Automatic pairing: if Home Assistant reports exactly one approved LG webOS television and one approved Android TV Remote device (either its remote entity or its same-device Android media player is in `HA_ALLOWED_ENTITIES`), Nook combines them automatically. The Android TV Remote integration's media players are excluded from standalone webOS cards. Explicit `HA_ANDROID_TV_REMOTES` takes precedence; use it for multiple devices or if the Home Assistant template registry is unavailable. No entity names or HDMI ports are guessed.
