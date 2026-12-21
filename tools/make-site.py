#!/usr/bin/env python3
"""Builds the website (site/*.html) from docs/*.md plus the hand-written home and features pages. Run: python3 tools/make-site.py"""
import html, re, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GH = "https://github.com/joelvwebb/hearth"
NAV = [("features", "Features"), ("kids", "Hearth Kids"), ("guide", "User guide"), ("install", "Install"), ("faq", "FAQ")]

def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    def link(m):
        txt, u = m.group(1), m.group(2)
        u = html.unescape(u)
        mm = re.match(r"^(?:\./)?([a-z-]+)\.md(#.*)?$", u)
        if mm: u = mm.group(1) + ".html" + (mm.group(2) or "")
        elif u.startswith("../"): u = f"{GH}/blob/main/{u[3:]}"
        return f'<a href="{html.escape(u)}">{txt}</a>'
    return re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, t)

def slug(t): return re.sub(r"[^a-z0-9]+", "-", re.sub(r"<[^>]+>|&\w+;", "", t.lower())).strip("-")

def md(src, faq=False):
    L, out, toc, i = src.split("\n"), [], [], 0
    while i < len(L):
        ln = L[i]
        if re.match(r"\s*```", ln):
            i += 1; code = []
            while i < len(L) and not re.match(r"\s*```", L[i]): code.append(L[i]); i += 1
            i += 1; out.append("<pre><code>" + html.escape("\n".join(c[min(len(c) - len(c.lstrip()), 3):] if c.startswith("   ") else c for c in code)) + "</code></pre>"); continue
        m = re.match(r"(#{1,3}) (.+)", ln)
        if m:
            n, t = len(m.group(1)), m.group(2); sid = slug(t)
            if n == 2: toc.append((sid, t))
            if n > 1: out.append(f'<h{n} id="{sid}">{inline(t)}</h{n}>')
            i += 1; continue
        if ln.startswith("|"):
            rows = []
            while i < len(L) and L[i].startswith("|"): rows.append([c.strip() for c in L[i].strip().strip("|").split("|")]); i += 1
            h, body = rows[0], [r for r in rows[2:]]
            out.append('<div class="tbl"><table><thead><tr>' + "".join(f"<th>{inline(c)}</th>" for c in h) + "</tr></thead><tbody>" + "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in body) + "</tbody></table></div>"); continue
        m = re.match(r"\s*(-|\d+\.) (.*)", ln)
        if m:
            ordered = m.group(1) != "-"; start = int(m.group(1)[:-1]) if ordered else 1; items = []
            while i < len(L):
                m = re.match(r"\s*(-|\d+\.) (.*)", L[i])
                if m and (m.group(1) == "-") == (not ordered): items.append(m.group(2)); i += 1
                elif L[i].startswith("   ") and items and not re.match(r"\s*```", L[i]) and L[i].strip(): items[-1] += " " + L[i].strip(); i += 1
                elif re.match(r"\s*```", L[i]) and L[i].startswith("   "): break
                else: break
            tag = "ol" if ordered else "ul"
            out.append(f'<{tag}{f" start={start}" if start > 1 else ""}>' + "".join(f"<li>{inline(x)}</li>" for x in items) + f"</{tag}>"); continue
        if not ln.strip(): i += 1; continue
        para = []
        while i < len(L) and L[i].strip() and not L[i].startswith(("#", "|", "- ")) and not re.match(r"\s*(\d+\. |```)", L[i]): para.append(L[i].strip()); i += 1
        if not para: i += 1; continue
        out.append("<p>" + inline(" ".join(para)) + "</p>" if not (faq and para[0].startswith("**")) else "@@Q" + " ".join(para))
    if faq:
        res = []
        for o in out:
            if o.startswith("@@Q"):
                m = re.match(r"\*\*(.+?)\*\*\s*(.*)", o[3:]); res.append(f'<details><summary>{inline(m.group(1))}</summary><p>{inline(m.group(2))}</p></details>')
            elif o.startswith("<pre") and res and res[-1].endswith("</details>"): res[-1] = res[-1][:-10] + o + "</details>"
            else: res.append(o)
        out = res
    return "\n".join(out), toc

def shell(page, title, desc, body, toc=None, wide=False):
    nav = "".join(f'<a href="{k}.html"{" aria-current=page" if k == page else ""}>{v}</a>' for k, v in NAV)
    side = ""
    if toc: side = '<nav class="toc" aria-label="On this page"><b>On this page</b>' + "".join(f'<a href="#{s}">{html.escape(t)}</a>' for s, t in toc) + "</nav>"
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><meta name="description" content="{html.escape(desc)}">
<meta name="theme-color" content="#000000"><meta property="og:type" content="website"><meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}">
<meta property="og:image" content="https://hearth.joelvwebb.com/social.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="icon-180.png"><link rel="stylesheet" href="style.css"></head>
<body><a class="skip" href="#main">Skip to content</a>
<header class="top"><a class="logo" href="index.html" aria-label="Hearth home"><img src="icon.svg" width="34" height="34" alt=""><span>Hearth</span></a>
<nav aria-label="Pages">{nav}</nav><a class="btn gh" href="{GH}">GitHub</a></header>
<main id="main" class="{'wide' if wide else 'doc'}">{body if wide else f'<div class="docwrap">{side}<article>{body}</article></div>'}</main>
<footer><div><b>Hearth</b><p>The household manager you host yourself. Free and open source (MIT).</p></div>
<div><b>Learn</b><a href="features.html">Features</a><a href="guide.html">User guide</a><a href="faq.html">FAQ</a><a href="kids.html">Hearth Kids</a></div>
<div><b>Run it</b><a href="install.html">Install the server</a><a href="android.html">Android and TV</a><a href="importing.html">Importing</a><a href="{GH}/releases/latest">Download the apps</a></div>
<div><b>Project</b><a href="{GH}">Source on GitHub</a><a href="{GH}/issues">Report a problem</a><a href="{GH}/blob/main/CHANGELOG.md">Changelog</a><a href="{GH}/blob/main/docs/architecture.md">How it works</a></div></footer>
</body></html>'''

def doc(page, src, title, desc, intro="", faq=False):
    text = open(f"{R}/docs/{src}.md").read()
    text = re.sub(r"^# .*\n", "", text, count=1)
    body, toc = md(text, faq)
    h = f'<h1>{html.escape(title)}</h1>' + intro
    open(f"{R}/site/{page}.html", "w").write(shell(page, f"{title} · Hearth", desc, h + body, toc))

def img(n, alt, cls="shot", w=None): return f'<img class="{cls}" src="img/{n}.webp" alt="{html.escape(alt)}" loading="lazy"{f" width={w}" if w else ""}>'

kids_intro = '<p class="lead">A child\'s phone or tablet that runs only what you allow, with the family calendar built in.</p><div class="strip">' + img("kids-phone", "The Hearth Kids home screen", "shot ph") + img("kids-bedtime", "Bedtime on the Hearth Kids home screen", "shot ph") + img("kids-dashboard", "A child's report in the parent Kids dashboard", "shot ph") + '</div>' + img("kids-tablet", "Hearth Kids on a tablet, sideways", "shot")
doc("kids", "kids", "Hearth Kids", "A managed launcher for a child's Android phone or tablet: approved apps with limits, bedtime, approved contacts, web filtering and parent location.", kids_intro)
doc("guide", "guide", "User guide", "How to use Hearth day to day: calendar, hours, tasks, money, goals, groceries, photos, Check In, notifications and the TV.")
doc("install", "install", "Install the server", "Run Hearth on your own machine with Docker, CasaOS, plain Node or a Cloudflare Tunnel.")
doc("android", "android", "Android phone, widgets and TV", "Install the Hearth phone app, widgets, notifications and the Android TV board.")
doc("importing", "importing", "Importing a calendar or budget", "Bring in .ics calendars and Excel or CSV budgets.")
doc("faq", "faq", "Frequently asked questions", "Setup, accounts, privacy, using Hearth and Hearth Kids.", faq=True)

# ---- features (hand-written gallery) ----
F = [
 ("Calendar", "calendar-w", "One color per person. Day, week and month views, repeating events, all-day banners, comments and attachments on any event, and `.ics` import. Events can carry pay, costs, a job or a time need, so the calendar feeds Hours and Money."),
 ("Hours and time needs", "hours-w", "Track time on several jobs with rates. Say that homework, side work or practice needs a number of hours a week and Hearth checks everyone's calendar and waking hours: is there room, or does it need a slot?"),
 ("Tasks and projects", "tasks-w", "Chores, to-dos and bigger projects with owners (more than one if you like), due dates and progress. Late items are called out on Today and the TV. Kids tick off their own."),
 ("Money", "money-w", "Budget categories, pay periods that match your payday, automatic paychecks and bills, and a forecast of what is left now and after the calendar plays out. Import a budget from Excel or CSV. Hidden from kids by the server, not just the screen."),
 ("Goals", "goals-w", "Money goals, big purchases and family goals with steps. See progress, the monthly amount needed, and a projected finish date. A saving can become an automatic bill that moves the goal forward."),
 ("Groceries and meals", "groceries-w", "A shared list for the shop and a dinner plan that appears on Today, the widgets and the TV."),
]
cards = "".join(f'<section class="feat {"flip" if i % 2 else ""}"><div><h3>{t}</h3><p>{inline(d)}</p></div>{img(im, t)}</section>' for i, (t, im, d) in enumerate(F))
more = [("Photos", "A family album with comments, a TV photo frame and screen saver, and a phone photo widget."),
        ("Check In", "Share where you are once, when you choose. Parents can ask a child where they are, or check now, and see the family on a map."),
        ("Chat and suggestions", "A household message thread, and a box for ideas that others can comment on."),
        ("Reports", "A report for every section."),
        ("Phone widgets", "Upcoming schedule, tasks and projects, groceries, budget, month calendar and next up."),
        ("Notifications", "Chat, event reminders, suggestions, tasks due and a 7 am daily briefing, from your own server."),
        ("Family TV board", "A read-only board of everyone's day, with weather, a dim timer and a screen saver."),
        ("Church year (optional)", "US holidays, the 1662 Prayer Book calendar and every Sunday's readings. Off unless you want it."),
        ("Roles that mean it", "Admin, Adult, Kid and Display, enforced on the server."),
        ("Works offline", "Each device keeps a copy and merges when it reconnects."),
        ("Private by design", "Your data sits in one encrypted file on your server. No analytics, no accounts with anyone else."),
        ("Backups", "Download a backup from any device and restore it anywhere.")]
grid = '<div class="grid">' + "".join(f"<div><h3>{t}</h3><p>{d}</p></div>" for t, d in more) + "</div>"
body = f'<div class="band"><h1>Everything the household needs, in one place</h1><p class="lead">Hearth is a calendar, a time tracker, a budget, a task list and a family hub that you host yourself.</p></div><div class="inner">{cards}<h2>And more</h2>{grid}<div class="cta"><a class="btn fill" href="guide.html">Read the user guide</a><a class="btn" href="install.html">Install Hearth</a></div></div>'
open(f"{R}/site/features.html", "w").write(shell("features", "Features · Hearth", "Calendar, hours, tasks, money, goals, groceries, photos, Check In, widgets, TV board and Hearth Kids.", body, wide=True))

# ---- home ----
steps = [("Run the server", "On a Raspberry Pi, a home server, a NAS or a small VPS. One Docker command, or one Node file. <a href=\"install.html\">Install guide</a>"),
         ("Make accounts", "The first account is the admin. Everyone else joins with a six-digit household code. Parents, kids and a TV each get the right view."),
         ("Add the apps", "Use any browser, install the Android phone app with widgets, put the board on the TV, or give a child a Hearth Kids phone.")]
home = f'''
<section class="hero"><div><h1>Run the household from one place.</h1>
<p class="lead">A family calendar, time tracker, budget, task list and photo album, color-coded by person. Hosted on your own server. Free.</p>
<div class="cta"><a class="btn fill" href="{GH}/releases/latest">Download the apps</a><a class="btn" href="install.html">Install the server</a><a class="btn" href="guide.html">User guide</a></div>
<ul class="facts"><li>Your data, encrypted on your server</li><li>No subscription, no tracking</li><li>Web, Android phone, Android TV</li></ul></div>
<div class="heroart">{img("calendar-w", "Hearth's week calendar, with one color per family member")}{img("today-p", "Today on a phone", "shot ph over")}</div></section>
<section class="inner"><h2>What it does</h2><p class="sub">Granular schedules for everyone, with the money and the chores attached.</p>
<div class="grid three">
<div><h3>See every schedule</h3><p>One color per person across day, week and month. Work shifts, school, activities and appointments, side by side.</p></div>
<div><h3>Know if there is time</h3><p>Say homework needs five hours a week. Hearth checks the calendar and tells you if the week has room.</p></div>
<div><h3>Track jobs and hours</h3><p>Several jobs per person, with rates, a live timer and reports.</p></div>
<div><h3>Budget with the calendar</h3><p>Pay and costs tied to events, automatic paychecks and bills, and a forecast of what is left.</p></div>
<div><h3>Keep the house running</h3><p>Chores, projects, goals, a shared grocery list and a dinner plan.</p></div>
<div><h3>Share the good parts</h3><p>A family photo album, chat, suggestions, and a wall TV board that shows the day.</p></div></div>
<p class="more"><a href="features.html">See all features</a></p></section>
<section class="plum"><div class="inner kidsrow"><div><h2>Hearth Kids</h2><p class="lead">Give a child a phone that is theirs, and yours to guide.</p>
<ul class="tick"><li>Only the apps you approve, with a daily time limit for each</li><li>Bedtime hours that pause everything overnight</li><li>Calls and texts only to people you add; unknown callers blocked</li><li>A family web filter, and location when you ask for it</li><li>A parent PIN for Settings, Wi-Fi and Bluetooth</li><li>A dashboard for you: screen time, apps, battery, last seen</li></ul>
<div class="cta"><a class="btn fill" href="kids.html">How Hearth Kids works</a></div></div>
<div class="strip">{img("kids-phone", "The Hearth Kids home screen", "shot ph")}{img("kids-dashboard", "The parent Kids dashboard", "shot ph")}</div></div></section>
<section class="inner"><h2>How it works</h2><ol class="steps">{"".join(f"<li><b>{a}</b><p>{b}</p></li>" for a, b in steps)}</ol></section>
<section class="inner"><h2>On every screen</h2><div class="devices">{img("today-p", "Today on a phone", "shot ph")}{img("groceries-p", "Groceries on a phone", "shot ph")}{img("tv", "The Android TV family board", "shot tv")}</div></section>
<section class="inner"><h2>Private, and yours</h2><div class="grid three">
<div><h3>Your server</h3><p>Everything lives in one encrypted file on a machine you own. Hearth makes no calls to outside services, and has no analytics.</p></div>
<div><h3>Honest roles</h3><p>Kids never receive the budget. The server does not send it, so it cannot leak through the screen.</p></div>
<div><h3>Open source</h3><p>Plain HTML, CSS and JavaScript and a one-file server with no dependencies. Read it, change it, keep it. <a href="{GH}">View on GitHub</a>.</p></div></div></section>
<section class="inner end"><h2>Ready when you are</h2><div class="cta"><a class="btn fill" href="install.html">Install Hearth</a><a class="btn" href="faq.html">Read the FAQ</a><a class="btn" href="{GH}">Source on GitHub</a></div></section>'''
open(f"{R}/site/index.html", "w").write(shell("home", "Hearth: the family calendar and household manager you host yourself", "Everyone's schedule, hours, chores, groceries and money in one place, color-coded by person. Self-hosted, encrypted, with Android phone, TV and Kids apps.", home, wide=True))
print("built")
