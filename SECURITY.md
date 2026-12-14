# Security

Hearth holds a family's calendar, schedules and finances, so security reports are welcome and taken seriously.

## Reporting a problem

Please **do not open a public issue** for a security problem. Use GitHub's private reporting instead: go to the **Security** tab of this repository and choose **Report a vulnerability**. Include what you found, how to reproduce it, and the version.

You can expect an acknowledgement within a few days. Fixes are released as a new version, and the report is credited unless you prefer otherwise.

## What Hearth does

- Passwords are salted scrypt hashes (minimum 10 characters). Sign-in attempts and wrong household codes are rate limited.
- All data at rest is encrypted with AES-256-GCM, keyed from `HEARTH_SECRET`.
- Session tokens are random 256-bit values; only their hashes are stored, and they expire after 90 days.
- In production the server refuses to start without a secret of 24 or more characters, and refuses plain HTTP that arrives through a proxy.
- Roles are enforced on the server. Kid and Display accounts are never sent money data.
- A strict Content-Security-Policy and HSTS are set.

## What it does not do

- **It is not end-to-end encrypted.** The running server can read household data. Host it on a machine you trust.
- There is no password reset by email, and no two-factor sign-in.
- The Android apps in releases are signed with the project's key. If you build your own, sign them with yours.

## Running it safely

- Serve it only over HTTPS.
- Keep `HEARTH_SECRET` (or `config/secret`) backed up **separately** from the data, and never commit it.
- Keep `HEARTH_OPEN_SIGNUP` at `0` so new accounts need the household code.
- Keep at least two admin accounts.
- Update regularly.

## Supported versions

Only the latest release receives fixes.
