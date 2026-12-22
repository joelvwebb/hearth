# Changelog

All notable changes. Versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

## [1.6.0]

- Server: photos and attachments can be stored in another folder, such as an external drive (`CONTENT_DIR`). Uploads are refused if the drive is not mounted. Earlier files stay where they are and still open.

- New website at hearth.joelvwebb.com: overview, features, Hearth Kids, user guide, install, Android and TV, importing and FAQ. Built from `docs/` by `tools/make-site.py`. New `docs/guide.md` user guide and Kids section in the FAQ.

## [1.5.2]

- Fix the Check In map showing "Access blocked" in a web browser: the site sends no referrer, which OpenStreetMap requires, so map tiles now send just the site's address.
- Check In map pins show the person's name.

## [1.5.1]

- Hearth Kids: fix the Check In map showing "Access blocked". Map tiles are now fetched with the app's own identity, as OpenStreetMap's usage policy requires.

## [1.5.0]

- Hearth Kids: **bedtime hours** (approved apps pause overnight), **web filtering** (family DNS, system-wide) and **blocking calls to and from unknown numbers**. All three are set per child in the Kids section.

## [1.4.0]

- **Hearth Kids**: a new Android app that turns a child's phone or tablet into a managed Hearth launcher: approved apps only with daily time limits, the family calendar and tasks, calls and texts to approved people, volume and brightness, a parent PIN for settings and Wi-Fi, and parent-triggered location. See [docs/kids.md](docs/kids.md).
- **Kids** section on parent accounts: each child's device report (screen time, apps, battery, last seen, location) and their rules.

## [1.3.0]

- Check in: a map of everyone's latest check-in (OpenStreetMap), and **Check now** for parents, which reads a child's phone location without a tap. The child allows this on their own phone (Android's "Allow all the time") and is notified every time.
- Photos: the Android app now picks and shrinks pictures itself, so uploading works, and the date comes from the picture's own date.
- TV: smaller text on the cards so more events fit.

## [1.2.0]

- Check in: share where you are with one tap (location is read only then, never in the background). Parents see each person's latest check-in and can ask a child where they are; the child gets a notification and answers with a tap. Children see only their own check-ins. Kept 30 days.
- Photo upload from the Android app no longer loses the picked pictures when the page redraws.

## [1.1.0]

- Family photo album: upload, grid sorted by month (newest or oldest), comments, a phone photo widget, and a TV photo frame that doubles as the screen saver.
- Attachments open and save in the Android app.
- New look: plum, teal and coral accents, solid event cards, pill day chips, and a new flame-in-a-ring logo with a launch screen.
- Daily briefing card and notification, a next-event note for the lock screen, and notification diagnostics (last check, test button).
- TV: smaller event text, names that shrink to fit, 8 second launch screen.
- Fixes: the Notifications panel on the phone, widget task ticks, safer proxy and file handling on the server.

- Android: notifications (chat, event reminders, suggestions, tasks due), checked from your own server; scrolling home-screen widgets with Add buttons, a tasks widget you can tick off, a budget widget and a month calendar widget.
- TV: pair with the household code (a parent approves it), corner menu, larger family boxes, Refresh.
- More: Sync now panel. Visible import buttons. Raspberry Pi board.
- F-Droid metadata and build recipes ([docs/fdroid.md](docs/fdroid.md)).

## [1.0.0]

First public release.

- Calendar with a color per person, repeating and all-day events, comments, `.ics` import.
- Hours: jobs, timers, time needs against available time.
- Tasks, household jobs and projects.
- Money: categories with planned amounts, flexible pay periods, automatic income and bills, calendar-linked income and costs, Excel and CSV budget import.
- Goals: financial, big purchases and family goals.
- Groceries and a dinner plan.
- Chat, suggestions and comments.
- Reports for every section.
- Accounts with Admin, Adult, Kid and Display roles; six-digit household code; encrypted storage.
- Holidays and the 1662 church year, with Sunday readings.
- Light and dark themes.
- Android phone app with five widgets, including a Family today widget that shows every member's events.
- Android TV board with dark mode, dimming and a system screen saver.
- Docker, CasaOS, Node and Caddy, and Cloudflare Tunnel install guides.

[Unreleased]: https://github.com/joelvwebb/hearth/compare/v1.5.2...HEAD
[1.5.2]: https://github.com/joelvwebb/hearth/compare/v1.5.1...v1.5.2
[1.5.1]: https://github.com/joelvwebb/hearth/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/joelvwebb/hearth/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/joelvwebb/hearth/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/joelvwebb/hearth/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/joelvwebb/hearth/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/joelvwebb/hearth/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/joelvwebb/hearth/releases/tag/v1.0.0

## Unreleased
- Meals: a weekly breakfast, lunch and dinner planner and a recipe box with photos. Send a recipe's or a whole week's ingredients to Groceries.
- Photos and files can be attached to events, tasks, projects, goals and recipes. Files are stored encrypted on your server, photos are shrunk before upload.
- Birthdays on each person, plus anniversaries, trips and other special days, shown as countdown cards with a confetti celebration on the day (web, TV, Pi board).
- Local weather on Today and the TV (Open-Meteo, only the town's coordinates are sent).
- TV: weather backdrop (rain, snow, clear night), a live "happening now" highlight, and a footer that rotates countdowns, dinner, the forecast and groceries.
- Tasks can be assigned to more than one person.
