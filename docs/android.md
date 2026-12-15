# Android phone app, widgets and TV

The Android apps are a thin Kotlin shell around the same web app, packaged with the interface inside. They connect to **your** Hearth server.

## Install the phone app

1. Download `Hearth-phone.apk` from the [latest release](https://github.com/joelvwebb/hearth/releases/latest) on the phone. Check the SHA-256 in `SHA256SUMS.txt` if you like.
2. Open the file. Android asks to allow installs from that app (your browser or file manager). Allow it for this install.
3. Open **Hearth**. On first run, enter your **server address** (for example `https://family.example.com`), then sign in or create an account.

Android 8.0 or newer. The server address must be `https`; Android blocks plain `http`.

To update, install the newer APK over the old one. Release builds are signed with the same key, so your data and sign-in stay.

## Widgets

Press and hold the home screen, choose **Widgets → Hearth**, and add any of these:

| Widget | Shows |
|---|---|
| **Upcoming schedule** | Events for **every** family member, for 1, 3, 5 or 7 days, with a colored dot for each person and their names. All-day items come first. |
| **Tasks & projects** | Open tasks and project progress, by person and how far ahead. |
| **Groceries** | The open grocery list. |
| **Budget** | What is left this month, and a scrolling list of your spending categories. Adults and admins only. |
| **Month calendar** | A full-size month grid. Each day shows a colored pip for every person with something on it. Use the arrows to change month, tap the month name to come back to this month, tap a day to open it, and tap **+ Add** for a new event. |
| **Next up** | The next event and tonight's dinner. |

Widgets draw from the last snapshot the app saved, so open the app once a day. A snapshot from an earlier day shows "Open Hearth to refresh today's view."

## Android TV

1. Create a **Display** account in Household → Accounts. Display accounts are read-only.
2. Install `Hearth-tv.apk` on the TV. Turn on developer options and network debugging on the TV, then from a computer on the same network:

   ```bash
   adb connect <tv-ip>:5555
   adb install Hearth-tv.apk
   ```

   Or copy the file to a USB stick and open it with a file manager app on the TV.
3. Open **Hearth** on the TV, enter your server address and sign in with the Display account.

The board shows each person's day, tasks and tonight's dinner. Buttons on it: **Show the week / today**, **Theme** (Dark, Light, Auto), **Dim after**, **TV screen saver** and **Sign out**. The TV app starts in dark mode.

### Screen saver

Two options:

- **System screen saver.** On the TV: **Settings → Device Preferences → Screen saver**, choose **Hearth family board**, and set **When to start**. It shows a dimmed board that drifts slowly to protect the screen. Any remote button ends it. The **TV screen saver** button on the board opens that screen.
- **Dim after.** The board keeps the TV awake while it is open, so the system screen saver will not start by itself. Use **Dim after** (Off, 5, 15, 30, 60 minutes) to dim in the app after that long without remote input.

If the TV hides the picker, set it from a computer:

```bash
adb shell settings put secure screensaver_components org.hearth.family.tv/org.hearth.family.HearthDream
```

## Build from source

Requirements: JDK 17 and the Android SDK (platform 34).

```bash
cd android
./sync-web.sh          # copies ../web into the app's assets
./gradlew assembleDebug
```

Outputs:

- `app/build/outputs/apk/debug/app-debug.apk` (phone)
- `tv/build/outputs/apk/debug/tv-debug.apk` (TV)

Run `./sync-web.sh` again whenever you change anything in `web/`, because the apps bundle a copy.

### Signing release builds

An update only installs over an older version if both were signed with the same key. Make one key and keep it safe:

```bash
keytool -genkeypair -v -keystore hearth-release.jks -alias hearth \
  -keyalg RSA -keysize 4096 -validity 10000
```

Then build with:

```bash
export HEARTH_KEYSTORE=$PWD/hearth-release.jks
export HEARTH_KEYSTORE_PASSWORD=...  HEARTH_KEY_ALIAS=hearth  HEARTH_KEY_PASSWORD=...
./gradlew assembleRelease -PversionName=1.0.0 -PversionCode=1
```

**Never commit the keystore or its passwords.** Losing the key means users must uninstall and reinstall to get updates.

For automatic release builds on GitHub, see [CONTRIBUTING.md](../CONTRIBUTING.md#releases).

## Notes

- The apps are a web view, so a change to the web app needs a rebuilt app to reach them.
- Both apps pin the server address you enter. Change it under Household → Server address.

## Widget settings

- **Upcoming schedule** scrolls. When you add it, pick how many days it shows: just that day, the next 3, 5 or 7. Tap the day chip in its header to cycle through them, and tap **+ Add** to jump straight to a new event.
- **Budget** scrolls through your spending categories with progress bars (red when over). When you add it, tick which categories to show; none ticked means all. Tap **+ Expense** or **+ Income** to jump straight to the entry screen.
- **Tasks & projects** lists your open tasks (due now, coming up, no date) and also shows your projects with progress bars, and has a **+ Add** button for a new task. When you add it, choose how far ahead to look (only what is due now, the next 7 days, or everything in the future) and whose tasks to show; tap the chip in its header to cycle the range later. Tap the box beside a task to tick or untick it. The widget shows the change at once, and the app records it the next time you open it.
- **Next up** has an **+ Add** button too, and so does **Groceries** (it opens the list with the item box ready).
- To change a setting later, long-press the widget and choose Reconfigure (Android 12 and newer), or remove it and add it again.

## Notifications (phone app)

**More → Notifications → Turn on.** Android 13 and newer asks once for permission.

Hearth does not use Google's push service, because your server is your own. Instead the phone asks your server every ten minutes or so (`GET /api/h/<code>/notify`) what is new and shows each item once. That means alerts can be up to about ten minutes late, and it costs almost no battery.

| Alert | When |
|---|---|
| Family chat | A message from someone else |
| Event reminders | 15 min, 30 min or 1 hour before an event starts (or off) |
| Suggestions | Parents see new ones; whoever sent one sees the reply |
| Tasks due | One note at 8 am listing what is due or late |

- Your server address must start with `https://` (Android blocks plain http).
- Nothing is stored on the server for this, and kids and display accounts only get what their role can see.
- Tapping an alert opens the right screen. While Hearth is on screen it stays quiet.
- Turning it on only records what already exists, so you are not buried in old messages.
- If a phone's battery saver stops background checks, set Hearth to "Unrestricted" under Android's app battery settings.

## Pairing the TV without typing a password

On the TV app choose **Pair with household code**, enter the six-digit household code (and the server address if asked), and the TV shows a second six-digit pairing code. On a phone or computer signed in as a parent: **Household → Accounts → Pair a TV**, enter that code. The TV signs in by itself within a few seconds.

- The household code alone never signs a TV in. A parent has to approve each pairing, and pairing codes expire after ten minutes.
- The TV gets its own view-only **Display** account named TV. Remove it under Accounts to sign that TV out.
- "Sign in with a password" is still there if you prefer it.
