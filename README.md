<div align="center">

**Website:** https://joelvwebb.github.io/hearth (turn on Settings, Pages, Source: GitHub Actions)

<img src="web/icon.svg" width="72" alt="">

# Hearth

**A family calendar and household manager you host yourself.**
Everyone's schedule, hours, chores, groceries and money in one place, color-coded by person.

[Download](#download) · [Install](#install-the-server) · [Features](docs/features.md) · [FAQ](docs/faq.md) · [Android and TV](docs/android.md) · [Raspberry Pi board](docs/raspberry-pi.md)

[![CI](https://github.com/joelvwebb/hearth/actions/workflows/ci.yml/badge.svg)](https://github.com/joelvwebb/hearth/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/joelvwebb/hearth)](https://github.com/joelvwebb/hearth/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-1F6F6B.svg)](LICENSE)

<img src="docs/img/calendar.png" alt="Hearth's week calendar, with one color per family member" width="860">

</div>

## What it is

Hearth is one app for the whole household. It runs as a small server on a machine you own (a Raspberry Pi, a home server, a NAS, a cheap VPS), and everyone uses it from a web browser, an Android phone app, or a wall-mounted Android TV.

- **No subscription, no account with anyone else.** Your data lives on your server, encrypted on disk.
- **No build step and no dependencies.** The server is one Node file. The app is plain HTML, CSS and JavaScript.
- **Made for real households.** Several parents, several kids, several jobs, one budget.

## What it does

| | |
|---|---|
| **Calendar** | Day, week and month views. One color per person. Repeating events, all-day events, comments on any event, `.ics` import. |
| **Hours** | Track time on jobs and activities with rates. Say how many hours something needs (homework, side work) and see whether the week has room for it. |
| **Tasks and projects** | Chores, to-dos and bigger projects, assigned to people with due dates. |
| **Money** | Budget categories with planned amounts, weekly, every-2-weeks, twice-a-month or monthly periods, automatic paychecks and bills, and income or costs tied to calendar events. Import an existing budget from Excel or CSV. |
| **Goals** | Financial goals, big purchases to save for, and family goals with steps. Shows monthly amounts and projected finish dates. |
| **Groceries and meals** | A shared list and a dinner plan. |
| **Talk** | Family chat, suggestions, and comments, so plans don't live in six different text threads. |
| **Reports** | A report for every section. |
| **Church year (optional)** | US holidays, the 1662 Prayer Book calendar, and a one-click way to add every Sunday's readings. Off by default for people who don't want it. |

See [all features](docs/features.md).

<table>
<tr>
<td><img src="docs/img/money-dark.png" alt="Money view in dark mode" width="420"></td>
<td><img src="docs/img/hours.png" alt="Hours and time needs" width="420"></td>
</tr>
<tr>
<td><img src="docs/img/goals-dark.png" alt="Goals in dark mode" width="420"></td>
<td><img src="docs/img/tv.png" alt="The Android TV family board" width="420"></td>
</tr>
</table>

<p align="center">
<img src="docs/img/phone-today.png" alt="Today on a phone" width="190">
<img src="docs/img/phone-calendar.png" alt="Week calendar on a phone" width="190">
<img src="docs/img/phone-groceries.png" alt="Groceries on a phone in dark mode" width="190">
</p>

## Download

Get the Android apps from the [latest release](https://github.com/joelvwebb/hearth/releases/latest).

| | File | For |
|---|---|---|
| Phone | `Hearth-phone.apk` | Android 8.0 or newer. Includes five home-screen widgets. |
| TV | `Hearth-tv.apk` | Android TV. A read-only family board and optional screen saver. |

Each release lists a SHA-256 checksum for both files in `SHA256SUMS.txt`. The apps are not on Google Play, so you install them by opening the file ("sideloading"). Steps are in [docs/android.md](docs/android.md).

There is no iPhone app. On an iPhone, open your Hearth address in Safari and choose **Share, Add to Home Screen**.

## Install the server

You need a machine that stays on, and a way to reach it over **HTTPS**. Passwords travel to the server, and the Android apps will not talk to plain `http` at all.

### Fastest: Docker Compose

```bash
git clone https://github.com/joelvwebb/hearth.git
cd hearth
docker compose up -d --build
```

Hearth is now listening on port **8787**. Put it behind HTTPS (see [Reach it from outside](#reach-it-from-outside)), open the address, and create the first account. **The first account becomes the admin.**

The encryption key is generated on first start and saved to `/DATA/AppData/hearth/config/secret` (edit the paths in `docker-compose.yml` to suit). **Back that file up somewhere separate from the data.** Without it nobody can read the data, including you.

### Other ways

| You use | Guide |
|---|---|
| CasaOS | [docs/install.md#casaos](docs/install.md#casaos) |
| A plain Linux box with Node 18+ and Caddy | [docs/install.md#node-and-caddy](docs/install.md#node-and-caddy) |
| Cloudflare Tunnel (no open ports) | [docs/install.md#cloudflare-tunnel](docs/install.md#cloudflare-tunnel) |
| Just trying it out | `node server/server.js`, then open http://localhost:8787 (unencrypted, with a warning) |

### Reach it from outside

Pick one:

- **Cloudflare Tunnel.** No open router ports, free HTTPS. Point a public hostname at `http://<server>:8787` and set `TRUST_PROXY=1` (the compose file already does).
- **Caddy.** Gets and renews a certificate for you. A ready-made file is in [`deploy/Caddyfile`](deploy/Caddyfile).
- **Tailscale or a VPN.** Only your devices can reach it. You still need HTTPS, which `tailscale serve` can provide.

## First run

1. Open your address and **Create an account**. You are the admin.
2. Add your family members and pick a color for each. Kids and adults can have separate logins.
3. **Household → Create a household code.** It is six digits.
4. On other devices choose **Create an account** and enter the code. New accounts start as **Kid** until a parent changes the role.
5. Optional: **Money → Import** to bring in a budget spreadsheet, **Calendar → Import** for `.ics` files.

| Role | Can do |
|---|---|
| Admin (parent) | Everything, including accounts and roles |
| Adult | Everything except managing people |
| Kid | Calendar, hours, tasks, groceries, chat, suggestions, comments. No money. |
| Display | Read-only. Made for the TV. |

Roles are enforced on the server, not only hidden in the app.

## Security in short

- Passwords are salted scrypt hashes, at least 10 characters. Sign-in attempts and wrong household codes are rate limited.
- Everything on disk is encrypted with AES-256-GCM, keyed from `HEARTH_SECRET`.
- Sign-in tokens are random 256-bit values, stored only as hashes, and last 90 days.
- In production the server will not start without a strong secret and will not accept plain HTTP.
- **It is not end-to-end encrypted.** The server can read household data while it runs. Host it on a machine you trust.

Details and how to report a problem: [SECURITY.md](SECURITY.md).

## Documentation

- [Features](docs/features.md)
- [Install and update](docs/install.md)
- [Android phone, widgets and TV](docs/android.md)
- [Raspberry Pi board (works on a Pi Zero W)](docs/raspberry-pi.md)
- [Importing a budget or calendar](docs/importing.md)
- [FAQ](docs/faq.md)
- [How it works](docs/architecture.md)

## Project layout

```
web/        the app: plain HTML, CSS and JavaScript, no build step
server/     accounts, encrypted storage and sync (Node 18+, no dependencies)
android/    phone app (app) and TV app (tv): a thin Kotlin shell around the web app
deploy/     Caddy, systemd and environment examples
casaos/     CasaOS import file and container entrypoint
docs/       guides and screenshots
tests/      checks for the calendar and lectionary rules
```

## Develop

```bash
npm test                    # runs the checks (Node 18+)
node server/server.js       # dev server on http://localhost:8787
```

Android needs JDK 17 and the Android SDK. See [docs/android.md](docs/android.md#build-from-source) and [CONTRIBUTING.md](CONTRIBUTING.md).

## F-Droid

Both Android apps are ready for F-Droid, with no Google services or trackers. See [docs/fdroid.md](docs/fdroid.md).

## License

[MIT](LICENSE). The [Atkinson Hyperlegible](https://brailleinstitute.org/freefont) font in `web/fonts` is by the Braille Institute and is used under its open font license.
