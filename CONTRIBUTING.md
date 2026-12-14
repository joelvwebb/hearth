# Contributing

Thanks for helping. Hearth is deliberately small: plain JavaScript, no build step, and a server with no dependencies. Changes that keep it that way are the easiest to merge.

## Ground rules

- **No new runtime dependencies** in `web/` or `server/` without a good reason. Discuss it in an issue first.
- Keep the web app working as **classic scripts** (no ES modules, no bundler) so it also runs from `file://` in the Android web view.
- Anything role-related must be enforced in `server/server.js`, not only hidden in the interface.
- Never commit secrets, keystores, real family data or screenshots that show it. Use the sample family.
- User-facing text is plain, in sentence case, and says what will happen.

## Getting set up

You need Node 18 or newer.

```bash
git clone https://github.com/joelvwebb/hearth.git
cd hearth
npm test                  # syntax checks and the calendar tests
node server/server.js     # http://localhost:8787 (unencrypted dev mode)
```

Open the app and choose **Only on this device**, then **More → Load sample family** for example data.

For Android work you also need JDK 17 and the Android SDK. See [docs/android.md](docs/android.md#build-from-source). Run `android/sync-web.sh` after any change under `web/`.

## Making a change

1. Open an issue first for anything bigger than a small fix.
2. Branch from `main`, make the change, and add or update a test in `tests/` when you touch calendar or lectionary rules.
3. Run `npm test`.
4. Describe what changed and why in the pull request, with a screenshot for visible changes (sample data only).

## Releases

Maintainers publish a release by pushing a version tag:

```bash
git tag v1.1.0 && git push origin v1.1.0
```

The **Release** workflow builds both APKs, writes `SHA256SUMS.txt`, and attaches them to a GitHub Release. The **Docker** workflow publishes the server image to `ghcr.io`.

For updates to install over older versions, the APKs must be signed with one stable key. Add these repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 hearth-release.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

Without them the workflow still runs, but attaches **unsigned** APKs that cannot be installed until signed. Creating the key is described in [docs/android.md](docs/android.md#signing-release-builds).

## Conduct

Be kind. See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
