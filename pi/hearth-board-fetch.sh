#!/bin/sh
# Downloads the family board from your Hearth server every minute and saves it as a local page.
# The browser shows the saved file, so a Wi-Fi hiccup never blanks the screen.
CONF="${HEARTH_BOARD_CONF:-$HOME/.config/hearth-board/conf}"
. "$CONF"
OUT="$HOME/.cache/hearth-board"; mkdir -p "$OUT"
TZ_NAME="$(cat /etc/timezone 2>/dev/null || echo UTC)"
page() { printf '<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="30"><body style="background:#0E1514;color:#DDE4E3;font:4vh sans-serif;padding:8vh 6vw"><h1>Hearth</h1><p>%s</p>' "$1" > "$OUT/board.html"; }
page "Connecting to your server..."
while :; do
  code=$(curl -s -m 25 -o "$OUT/new.html" -w '%{http_code}' -H "Authorization: Bearer $TOKEN" "$SERVER/api/h/$CODE/board?tz=$TZ_NAME&refresh=60")
  case "$code" in
    200) mv "$OUT/new.html" "$OUT/board.html" ;;
    401) page "This display was signed out. Run: sh ~/hearth/pi/setup.sh" ;;
    000) [ -s "$OUT/board.html" ] || page "Can't reach $SERVER. Check Wi-Fi." ;;
    *)   page "The server answered with an error ($code)." ;;
  esac
  sleep 60
done
