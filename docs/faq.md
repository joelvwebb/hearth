# FAQ

## Setup

**Do I need to be technical to run it?**
You need to be comfortable copying a few commands into a terminal, and to have a machine that stays on. The [install guide](install.md) covers Docker, CasaOS and a plain Linux box.

**What do I need to host it?**
Anything that runs Docker or Node 18 or newer: a Raspberry Pi, a mini PC, a NAS, a home server, or a small VPS. It is light. Data for a family is a few megabytes.

**Do I need a domain name?**
For use outside your house, yes, in practice. HTTPS needs a name, and the Android apps require HTTPS. A Cloudflare Tunnel or Tailscale can give you one without opening router ports.

**Why does it say "Use https."?**
You opened Hearth over plain `http` while it is set to trust a proxy (`TRUST_PROXY=1`). Use your HTTPS address, including at home. For a quick test on your own network, set `TRUST_PROXY=0`, then set it back.

**Can I try it without a server?**
Yes. Open the app and choose **Only on this device**, or run `node server/server.js` and open http://localhost:8787. A one-click **Load sample family** under More → Your data fills it with example data.

**Is there an iPhone app?**
No. In Safari, open your Hearth address and use **Share → Add to Home Screen**. The phone layout works well that way. You will not get widgets on iPhone.

## Accounts

**How do my family members join?**
An admin creates a six-digit household code under **Household**. Anyone enters it when creating an account. New accounts start as **Kid** until a parent changes the role in Household.

**Can kids see the budget?**
No. Kid and Display accounts never receive money, categories, jobs, automatic bills or money goals from the server at all. They are not just hidden in the interface.

**I forgot a password.**
There is no reset feature yet, and no email. People can change their own password when signed in. If someone is locked out, an admin can add them a new account under Household → Accounts. Keep at least two admins, and store the admin password in a password manager.

**What is the Display role?**
A read-only account for the wall TV. Sign the TV app in once. Sign-ins last 90 days.

## Data and privacy

**Where is my data?**
In one encrypted file on your server (`data.enc`), and a copy on each device you use, in that device's browser or app storage.

**Is it end-to-end encrypted?**
No. Data is encrypted on disk with a key derived from `HEARTH_SECRET`, and encrypted in transit by HTTPS, but the running server can read it. Host it on a machine you trust.

**What do I back up?**
Two things, stored separately: the data folder and the secret. With the Docker setup those are `/DATA/AppData/hearth/data` and `/DATA/AppData/hearth/config/secret`. **Without the secret the data cannot be recovered.** You can also download a backup file from any device under More → Your data.

**Does it phone home or use analytics?**
No. Hearth makes no requests to outside services. The fonts and lectionary data are bundled.

**Does it work offline?**
Each device keeps its own copy, so you can view and edit without a connection. Changes merge by newest edit when the device reconnects. If two people edit the same item while offline, the later edit wins for that item.

## Using it

**How do I get my existing budget in?**
Money → Import accepts Excel (`.xlsx`) and CSV, in a "date per row, category per column" layout or a simple list. Importing the same file twice does not create duplicates. See [importing](importing.md).

**How do I get my existing calendar in?**
Export an `.ics` file from Google Calendar, Apple Calendar or Outlook and use Calendar → Import. One event or many both work.

**Can it sync with Google Calendar live?**
No. Hearth imports `.ics` files but does not keep a live link to other calendars.

**The widgets show "Open Hearth to refresh today's view."**
Widgets draw from the last snapshot the app saved, and a snapshot from an earlier day counts as stale. Open the app once a day and they refresh whenever it syncs.

**The TV screen saver does not appear in the picker.**
Some TVs hide it. Set it from a computer: `adb shell settings put secure screensaver_components org.hearth.family.tv/org.hearth.family.HearthDream`

**Why do the Android apps ask for a server address?**
The apps contain the interface but no server of their own. Enter your Hearth address (for example `https://family.example.com`) the first time.

## Hearth Kids

**What is Hearth Kids?**
A separate Android app that turns a child's phone or tablet into a managed Hearth launcher: only approved apps with daily limits, bedtime hours, calls and texts to approved people, a web filter and a parent PIN. See [Hearth Kids](kids.md).

**Does it work on any phone?**
It needs Android 8 or newer, and Android 10 or newer for the web filter and unknown-caller blocking. For the strong lock-down it must be set up as the phone's device owner, which Android allows only on a phone with no accounts on it. Without that, it still works as a launcher but the child can leave it.

**Can my child get around it?**
Not through Settings, installing apps, changing the clock or turning off Wi-Fi: those are locked and need your PIN. Two honest limits: the web filter works by site category, so keep browsers off the approved list for young children, and incoming texts from unknown numbers still arrive on the phone (they are just never shown in Hearth Kids).

**Can I see their messages?**
No. Parents see screen time, apps, battery and location, not what the child writes.

**How fast do changes reach the phone?**
About every 5 to 10 minutes. There is no push service, because the server is your own.

## Updating

**How do I update?**
Pull the new code, rebuild and restart: `git pull && docker compose up -d --build`. Back up first. Update the Android apps by installing the newer APK over the old one (releases are signed with the same key). See [install](install.md#update).
