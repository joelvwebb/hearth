# Raspberry Pi board

Turn a Raspberry Pi, even an original **Pi Zero W**, into a full-screen family board for a monitor or TV.

The full web app is too heavy for the Zero W's single slow core. So Hearth's server draws a plain, no-JavaScript page of today for everyone (the same content as the TV app), and the Pi only has to show it.

## What you need

- A Pi Zero W (or any Pi) with a microSD card, power supply and a mini-HDMI to HDMI cable
- Wi-Fi in range
- Hearth already running and reachable over HTTPS (see [install](install.md))

## 1. Make a Display account

In Hearth, open **Household, Accounts** and add a person with the role **Display** (read-only). Give it a username and a password. Don't reuse a parent's login.

## 2. Install the Pi's system

1. In Raspberry Pi Imager choose **Raspberry Pi OS Lite (32-bit)**.
2. In the settings (gear icon) set a hostname, a username and password, your Wi-Fi and your time zone, and turn on SSH.
3. Boot the Pi and connect from your computer: `ssh youruser@hearth-board.local`.

## 3. Run the setup

Copy the `pi` folder to the Pi (or `git clone` this repository on it), then:

```bash
sh pi/setup.sh
```

It asks for your server address, the six-digit household code and the Display account's login. The password is used once to sign in and is **not** saved; only a sign-in token is stored in `~/.config/hearth-board/conf` (readable only by you). It then installs a small X server and Chromium, starts a service that refreshes the board every minute, and sets the Pi to start the board on boot.

```bash
sudo reboot
```

First boot after setup takes a minute or two on a Zero W.

## How it works

- `GET /api/h/<code>/board` on your server returns today as one HTML page. It needs the Display account's sign-in, and the server only sends what that role may see (no money data).
- `pi/hearth-board-fetch.sh` downloads it every 60 seconds into a local file. Chromium in kiosk mode shows that file, so a Wi-Fi drop leaves the last good board on screen instead of an error.
- The Pi keeps itself signed in: the server renews the token while the board polls.

## Troubleshooting

| What you see | Do this |
|---|---|
| "This display was signed out" | Run `sh pi/setup.sh` again. |
| "Can't reach ..." | Check Wi-Fi and that the server address opens in a browser. |
| Black screen, no board | `systemctl status hearth-board` and check the HDMI cable and TV input. |
| Wrong time or day | Set the Pi's time zone: `sudo raspi-config`, Localisation Options. |
| Edges cut off | `sudo raspi-config`, Display Options, and adjust overscan. |

To change the refresh rate, edit `sleep 60` in `pi/hearth-board-fetch.sh` and restart: `sudo systemctl restart hearth-board`.
