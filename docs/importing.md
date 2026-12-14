# Importing a calendar or a budget

Imports run in your browser. Nothing is uploaded anywhere except into your own Hearth data.

## Calendar (`.ics`)

**Calendar → Import** accepts one event or a whole calendar exported from Google Calendar, Apple Calendar or Outlook.

- Choose whose calendar the events belong to. Hearth will not import until you pick someone.
- Time zones are converted to local time, including Windows time zone names.
- Weekly repeats (with `UNTIL` and exceptions) stay as repeating events. Other repeats, such as every second week or "second Tuesday", are expanded into individual events.
- Multi-day all-day items are split into one event per day.
- Importing the same file again adds nothing new.

## Budget (Excel or CSV)

**Money → Import** reads `.xlsx` (without needing any library) and `.csv`.

Two layouts are recognized:

- **Grid:** one row per payday or date, one column per category, like many household spreadsheets. Hearth detects the date column, the income column and the category columns.
- **List:** one row per transaction with date, description, category and amount.

You see a preview first: how many transactions, money in and money out, and which categories were found. Totals or summary sheets are skipped. Choose which sheets to bring in.

Hearth also sets up your pay period from the dates it finds and proposes planned amounts per category from the averages. Check them before you rely on them.

Importing the same file twice adds nothing new, because each imported transaction has a fixed identity.
