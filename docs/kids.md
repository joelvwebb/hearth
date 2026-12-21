# Hearth Kids

Hearth Kids is the Hearth app turned into a child's whole phone: the home screen shows only the apps a parent approved, the family
calendar and tasks, and the people the child may call and text. Parents see how the phone is used from the **Kids** section of
their own Hearth account.

## What it does

| | |
|---|---|
| Home screen | Replaces the launcher. Only parent-approved apps appear, each with time left today. |
| App limits | A parent picks the apps and a daily time for each. When the time is up the app is paused until midnight. |
| Calendar, tasks | The same family calendar and task list as everyone else. |
| Calls and texts | Only the people a parent added. The app checks every number itself; the phone's dialer and messages apps are not reachable. |
| Location | The child can check in. A parent can press **Check now**: the phone sends its location without a tap, and tells the child every time. |
| Settings, Wi-Fi, Bluetooth, USB | Locked. A parent enters the PIN to open them for 10 minutes. |
| Volume and brightness | The child can change these from the home screen. |
| Bedtime | A parent sets hours (for example 9 pm to 7 am). Every approved app pauses overnight; calls to the child's list still work. |
| Web filter | A family DNS service (Cloudflare or CleanBrowsing, or your own Private DNS host) blocks adult and malicious sites in every app and browser. |
| Unknown numbers | Calls to and from anyone not on the list are rejected. Emergency numbers always work. Texts from other numbers are never shown. |
| Kids dashboard | For each child: last seen, battery, screen time today and for 7 days, time per app, last location. |

Tablets work upright and sideways.

## Setting up a phone

The strong version needs Hearth Kids to be the phone's **device owner**. Android allows that only on a phone with no accounts.

1. On the phone: turn on Developer options and **USB debugging**. Remove any Google account (Settings, Passwords & accounts).
2. Plug the phone into a computer that has `adb`, and run: `android/kids-setup.sh Hearth-kids-1.5.0-debug.apk`
3. On the phone, choose the **parent PIN**, then sign in with the child's Hearth account (a parent creates it under **Household**).
4. In Hearth, open **Kids**: tick the apps the child may use, set time limits, add the people they can call and text.

Without device-owner status the launcher still works, but Android lets the child leave it, so the dashboard shows "not fully managed".

## Limits worth knowing

- A parent's rules and **Check now** reach the phone about every 5 to 10 minutes (there is no push service).
- Blocking unknown calls needs Android's call screening role, which the setup script grants (Android 10 or newer). Texts from other numbers still arrive on the phone but are never shown in Hearth Kids. Group and picture messages are not supported.
- The web filter works through Android's Private DNS (Android 10 or newer). It blocks by site category and does not read pages, and an app or browser with its own built-in DNS settings can go around it, so keep browsers off the approved list for young children.
- Bedtime uses the phone's own clock; time changes are locked.
- The child sees no notifications while locked in, except the ones Hearth shows itself.
- Texts the child sends from the launcher are kept by Hearth, not by Android's own messages app.
- Time is counted from Android's usage statistics, per app in the foreground. It is approximate to the minute.
- Taking the phone back: PIN, Parent settings, **Stop managing this phone** (or `adb shell dpm remove-active-admin org.hearth.family.kids/.AdminReceiver`).
