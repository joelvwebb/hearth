# Hearth on PhoneBox

Shows your Hearth household on a [PhoneBox](https://github.com/ersinkoc/phonebox) panel (an old phone or tablet used as a desk display).
`hearth-phonebox.js` runs on the computer that runs the PhoneBox agent, reads Hearth, and pushes values to PhoneBox every minute. Node 18+, no packages.

## Set up

```sh
cd hearth/phonebox
node hearth-phonebox.js setup     # server address + household code, then approve the 6-digit code in Hearth > Household > Accounts > Pair a TV
node hearth-phonebox.js           # keep it running (see below to start at login)
```

It signs in as a view-only "TV" account; no password is stored. The sign-in is saved in `~/.config/hearth-phonebox/conf.json` (only you can read it).
Remove it any time in Hearth > Household > Accounts.

## Add widgets in PhoneBox

In the PhoneBox editor (http://127.0.0.1:8765) add a **Pushed value** widget and set its key (list style shows the items):

| Key | Shows |
|---|---|
| `hearth-today` | today's events, then the next 5 days (set `HEARTH_DAYS=1..14`) |
| `hearth-next` | the next event today |
| `hearth-tasks` | tasks due today or late, with who they're for |
| `hearth-groceries` | what's still on the shopping list |
| `hearth-cal` | the month calendar (this month and next), for a **Custom HTML** widget: paste `calendar-widget.html` into it. Tap a day to see its events; arrows change month. |
| `hearth-<name>` | one person's day, e.g. `hearth-alex` (lowercase, dashes for spaces), in their color |

Values expire after 5 minutes, so a stopped bridge doesn't leave stale data on the panel.

## Start at login (Linux)

```sh
mkdir -p ~/.config/systemd/user && cat > ~/.config/systemd/user/hearth-phonebox.service <<UNIT
[Unit]
Description=Hearth to PhoneBox
After=network-online.target
[Service]
ExecStart="$(command -v node)" "$PWD/hearth-phonebox.js"
Restart=on-failure
[Install]
WantedBy=default.target
UNIT
systemctl --user enable --now hearth-phonebox
```

Set `PHONEBOX=http://host:8765` if the agent is not on this computer.

## Full-page hub for a monitor

While the bridge runs it also serves a full-screen dashboard at **http://127.0.0.1:8790/**: a clock, today's events, tasks and groceries on the left and a large month calendar on the right.
Open it in a browser on the monitor and press F11 (or `chromium --kiosk http://127.0.0.1:8790/`). It refreshes by itself; arrow keys change month, Home returns to this month.
It works on any screen shape and shows "Not updating" if the bridge stops.

To open it from another computer on your network, start the bridge with `HEARTH_HUB_HOST=0.0.0.0` (anyone on your network could then see the calendar), and change the port with `HEARTH_HUB_PORT`.

## Run the hub on the monitor computer itself

The hub talks to your Hearth server directly (for example `https://family.webb-server.website`), so it can run on any computer with Node 18, on any network. It does not need the computer that runs PhoneBox.

On the monitor computer, copy the `phonebox` folder (or clone the repo), then:

```sh
cd phonebox
node hearth-phonebox.js setup            # server address, household code, then approve the 6-digit code in Hearth
PHONEBOX=off node hearth-phonebox.js     # hub only; open http://127.0.0.1:8790/ in the browser on that computer
```

Each computer you pair shows up as its own view-only account in Hearth > Household > Accounts, so you can remove one without affecting the others.
