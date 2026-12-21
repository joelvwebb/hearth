# User guide

A tour of Hearth for the people who live with it. Setting up the server is covered in [Install](install.md); this page starts once you can open Hearth in a browser or the phone app.

## Getting started

### Create your account
1. Open your Hearth address. The first screen asks you to create an account.
2. The **first account is the admin**. Everyone else joins with the six-digit **household code** (Household, near the bottom of the menu).
3. New accounts start as **Kid** until a parent changes the role.

You can also choose **Only on this device** to try Hearth with no server. **More → Your data → Load sample family** fills it with example data so you can look around.

### The roles
| Role | Can do |
|---|---|
| **Admin** | Everything, including accounts, roles and the household code. |
| **Adult** | Everything except managing accounts. Sees money and the Kids dashboard. |
| **Kid** | Sees the calendar, their tasks, groceries, photos, chat and family goals. Cannot see money, jobs or bills. The server never sends them that data. |
| **Display** | Read-only, made for the wall TV. |

### Find your way around
On a phone, the bar at the bottom has **Today, Calendar, Hours, Tasks** and **More**. On a computer the same sections are down the left side. Everything else lives under **More**.

## Today

The first screen. It greets you, shows the day's holiday or church-year note, and gives each person a card with a ring for how much of their day is booked and a list of what they have on. At the top, **Your day** summarizes events, tasks due and what is next. On the phone, a daily briefing notification arrives at 7 am if you turn it on.

## Calendar

- Switch between **Day, Week and Month**. Tap a person's name above the grid to show or hide their events.
- **Add** creates an event. Pick who it is for (one or several people), the time, and whether it repeats: daily, weekdays, certain days each week, or monthly, with an optional end date.
- Tick **All day** for events with no time; they sit in a banner above the hours.
- Open an event to add **comments**, attach files or photos, or tie **pay or costs**, a **job** or a **time need** to it. That is how the calendar feeds Hours and Money.
- **Import calendar** brings in `.ics` files from Google, Apple or Outlook. See [Importing](importing.md).
- **Holidays** turns on US holidays and the church year, per device.

## Hours

Hours answers two questions: how much did I work, and is there room for what still has to be done.

- **Jobs.** Give each job a name and an hourly rate. A person can have several.
- **Timer and logs.** Start the live timer, or add time by hand.
- **Time needs.** Say that something needs a number of hours per week or month: homework, side work, practice. Hearth looks at everyone's calendar and waking hours and tells you whether there is enough free time, or flags **needs a slot** or **not enough time**.

## Tasks and projects

- Add tasks with an owner (one or more people) and a due date. Late tasks are called out on Today.
- **Projects** group bigger jobs with steps and a progress bar.
- Kids can tick off their own tasks.

## Money

Money is hidden from Kid and Display accounts.

1. **Set your pay period** (weekly, every two weeks, twice a month or monthly) and the next payday.
2. **Add budget categories** with a planned amount each.
3. **Add automatic items:** a paycheck, rent or a subscription, once, with its schedule. Items set to log themselves post on the day, even if the app was closed (up to 45 days back). Others wait under **Confirm from the calendar**.
4. **Log spending** as it happens, or confirm what the calendar suggests.

The **forecast** shows what is left now and what will be left if the calendar plays out. To bring in an existing budget, use **Import** with an Excel or CSV file. See [Importing](importing.md).

## Goals and projects

Three kinds of goal: **financial goals**, **big purchases** to save for, and **family goals** with optional steps. Each shows progress, the monthly amount needed to finish by a date, and a projected finish date. A monthly saving can become an automatic bill that moves the goal forward. Family goals are visible to everyone, and kids can tick off steps.

## Groceries and meals

The **grocery list** is shared: add items with quantities and check them off at the shop. The **dinner plan** shows on Today, in the widgets and on the TV board. Recipes can be saved and added to the plan.

## Chat and suggestions

**Chat** is the household's own message thread. **Suggestions** is a box for ideas ("Can we get a dog?"): anyone can post one, others can comment, and parents can reply.

## Photos

A shared family album. Add photos from a phone or computer, browse them in a grid grouped by month, and comment on any one. The TV can show them as a photo frame or screen saver, and the phone has a photo widget.

## Check In

Check In is for letting the family know where you are, once, when you choose. Nothing tracks you in the background.

- **Check in:** pick a place chip (Home, School, Work, and so on), add a note if you like, and tap Check in. Your phone reads its location once.
- **Map:** see the latest check-in for each person on a map, with each pin carrying that person's name.
- **Parents** can **Ask where** (the child gets a prompt to check in) or **Check now**, which asks the child's phone to answer without a tap. The child is always told when this happens, and Check now needs them to have allowed location "all the time".
- **Kids** see only their own check-ins and the requests aimed at them.

## Kids

Parents with a Hearth Kids phone or tablet get a **Kids** section: screen time, apps, battery, last location, and the rules for each child (apps and limits, bedtime, web filter, approved contacts). The full explanation is on the [Hearth Kids](kids.md) page.

## Reports

Calendar, Hours, Tasks, Money and Goals each have a **Report** button that summarizes that section for a chosen period.

## On your phone

### Install the app
Download `Hearth-phone.apk` from the [latest release](https://github.com/joelvwebb/hearth/releases/latest), open it, and enter your server address the first time. Full steps are on the [Android and TV](android.md) page. On an iPhone, open your address in Safari and choose **Share, Add to Home Screen**.

### Widgets
Six home-screen widgets: **Upcoming schedule, Tasks and projects, Groceries, Budget, Month calendar** and **Next up**. Open the app once a day so they stay fresh.

### Notifications
**More → Notifications → Turn on.** Hearth checks your own server about every ten minutes for chat messages, event reminders, suggestions and tasks due. If a notification never arrives, open the same card and read the **Last check** line, then press **Send a test**.

## On the family TV

Create a **Display** account, install `Hearth-tv.apk`, and sign in (or pair with the household code, approved by a parent). The board shows each person's day, tasks and dinner, and can turn into a photo frame or screen saver. See [Android and TV](android.md).

## Your data

- **Backup:** More → Your data → Download backup. A restore file works on any device.
- **Local first:** every device keeps its own copy, so Hearth works offline and merges when it reconnects. If two people change the same item offline, the later edit wins.
- **Privacy:** Hearth makes no requests to outside services, and its data lives on your own server. The one exception is the Check In map, which loads map pictures from OpenStreetMap.

## Tips

- Give each person a color you can tell apart at a glance; it appears everywhere.
- Keep at least **two admins** and store the admin password in a password manager. There is no email reset.
- Use the **household code** only for people you invite, and change it if it spreads.
