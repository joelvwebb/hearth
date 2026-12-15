#!/bin/sh
# Turns a Raspberry Pi into a full-screen Hearth family board.
# Run it ON the Pi, as your normal user (not root):   sh setup.sh
set -e
[ "$(id -u)" -ne 0 ] || { echo "Run this as your normal user, not with sudo."; exit 1; }
HERE="$(cd "$(dirname "$0")" && pwd)"
printf 'Your Hearth address (for example https://family.example.com): '; read -r SERVER
SERVER="${SERVER%/}"
printf 'Household code (6 digits): '; read -r CODE
printf 'Display account username (a Display/viewer account made in Household, Accounts): '; read -r USERNAME
printf 'Its password (hidden, not saved): '; stty -echo; read -r PASS; stty echo; echo
BODY=$(printf '{"email":"%s","password":"%s"}' "$USERNAME" "$(printf '%s' "$PASS" | sed 's/\\/\\\\/g; s/"/\\"/g')")
RESP=$(curl -s -m 30 -X POST -H 'Content-Type: application/json' -d "$BODY" "$SERVER/api/login") || { echo "Can't reach $SERVER"; exit 1; }
PASS=""; BODY=""
TOKEN=$(printf '%s' "$RESP" | grep -o '"token":"[^"]*"' | head -1 | cut -d'"' -f4)
[ -n "$TOKEN" ] || { echo "Sign-in failed: $RESP"; exit 1; }
mkdir -p "$HOME/.config/hearth-board"; umask 077
printf 'SERVER=%s\nCODE=%s\nTOKEN=%s\n' "$SERVER" "$CODE" "$TOKEN" > "$HOME/.config/hearth-board/conf"
echo "Signed in. Only a sign-in token is stored, never the password."

echo "Installing the display software (a few minutes on a Pi Zero)..."
sudo apt-get update -qq
sudo apt-get install -y --no-install-recommends xserver-xorg xinit x11-xserver-utils unclutter curl ca-certificates fonts-dejavu-core
BROWSER=$(command -v chromium-browser || command -v chromium || true)
if [ -z "$BROWSER" ]; then sudo apt-get install -y chromium-browser || sudo apt-get install -y chromium; BROWSER=$(command -v chromium-browser || command -v chromium); fi

sudo tee /etc/systemd/system/hearth-board.service >/dev/null <<UNIT
[Unit]
Description=Hearth board fetcher
After=network-online.target
Wants=network-online.target
[Service]
User=$(id -un)
ExecStart=/bin/sh $HERE/hearth-board-fetch.sh
Restart=always
RestartSec=10
[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload; sudo systemctl enable --now hearth-board.service

cat > "$HOME/.xinitrc" <<XRC
xset s off; xset -dpms; xset s noblank
unclutter -idle 1 -root &
while :; do
  $BROWSER --kiosk --incognito --noerrdialogs --disable-infobars --no-first-run --disable-translate \\
    --disable-features=Translate --disk-cache-dir=/dev/null --user-data-dir=/tmp/hearth-kiosk \\
    file://$HOME/.cache/hearth-board/board.html
  sleep 3
done
XRC
grep -q 'hearth-board' "$HOME/.bash_profile" 2>/dev/null || cat >> "$HOME/.bash_profile" <<'BP'
# hearth-board: start the board on the first console
[ -z "$DISPLAY" ] && [ "$(tty)" = /dev/tty1 ] && exec startx
BP
sudo raspi-config nonint do_boot_behaviour B2 2>/dev/null || echo "Turn on console auto-login: sudo raspi-config, System Options, Boot / Auto Login, Console Autologin."
echo "Done. Reboot to start the board:  sudo reboot"
