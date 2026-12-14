# How it works

```
 phone / browser / TV ──HTTPS──►  server.js  ──►  data.enc (AES-256-GCM)
   local copy in the device         accounts, roles, sync
```

## The app (`web/`)

Plain HTML, CSS and JavaScript loaded as classic scripts, so it also runs from `file://` inside the Android web view. There is no build step.

| File | Role |
|---|---|
| `js/core.js` | Data model, roles, sync, budget periods, automatic bills |
| `js/views.js` | Every screen |
| `js/ui.js` | Dialogs, actions, screen saver, widget snapshot |
| `js/reports.js` | Section reports |
| `js/import.js` | `.ics` and budget importers |
| `js/church.js` | Holidays and the church year |
| `js/lectionary.js` | Sunday names and readings |

State lives in `localStorage` on each device, so the app works offline.

## Sync

Every record has an `id`, an update time `u`, and optionally `del` for deletes. A device and the server merge each collection by newest `u`, per record. The collections are: members, events, jobs, needs, logs, tasks, projects, goals, categories, transactions, groceries, meals, comments, suggestions, chat, recurring and contribs.

Automatic bills and imported rows use deterministic ids (for example `rec:<id>:<date>` or `imp:<hash>`), so running them twice never duplicates anything.

## The server (`server/server.js`)

One file, no dependencies, Node 18+.

- Passwords: scrypt with a per-user salt.
- Sessions: random 256-bit tokens; only the SHA-256 is stored; 90-day expiry; sent as `Authorization: Bearer`.
- Storage: the whole store is encrypted with AES-256-GCM, key derived with scrypt from `HEARTH_SECRET`.
- Roles (`admin`, `adult`, `kid`, `viewer`) are enforced on every read and write. Kid and viewer accounts are never sent `transactions`, `categories`, `jobs`, `recurring` or `contribs`, and kids only receive family goals.
- Hardening: rate limits, a strict Content-Security-Policy, HSTS, and `X-Forwarded-Proto` enforcement behind a proxy.

## Android

Two Gradle modules (`app`, `tv`) share one Kotlin shell. It loads the bundled web app in a web view and adds a few JavaScript bridges: saving files, opening the screen saver settings, and pushing the widget snapshot. `HearthDream` is the TV's system screen saver.
