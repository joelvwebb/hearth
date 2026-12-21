#!/bin/sh
# Sets up a child's phone with Hearth Kids. Run it on a computer with the phone plugged in (USB debugging on).
#   ./kids-setup.sh path/to/Hearth-kids-X.Y.Z-debug.apk
# The phone must have NO accounts on it (remove the Google account first: Settings, Passwords & accounts), or Android
# refuses to make Hearth Kids the device owner. Afterwards a Google account can be added back by a parent (PIN, Settings).
set -e
APK="${1:?give the path to the Hearth Kids APK}"
PKG=org.hearth.family.kids
adb install -r "$APK"
adb shell dpm set-device-owner "$PKG/.AdminReceiver"
for p in CALL_PHONE SEND_SMS READ_SMS ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION ACCESS_BACKGROUND_LOCATION POST_NOTIFICATIONS; do adb shell pm grant "$PKG" "android.permission.$p" 2>/dev/null || true; done
adb shell appops set "$PKG" GET_USAGE_STATS allow
adb shell appops set "$PKG" WRITE_SETTINGS allow
adb shell cmd role add-role-holder --user 0 android.app.role.CALL_SCREENING "$PKG" || echo "Could not grant call screening: unknown numbers will not be blocked."
adb shell cmd package set-home-activity "$PKG/.KidsActivity" || true
adb shell am start -n "$PKG/.KidsActivity"
echo "Done. On the phone: choose a parent PIN, then sign in with the child's Hearth account."
