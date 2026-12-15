# Publishing on F-Droid

Hearth has no dependencies at all (no Google services, no analytics, no libraries), so it meets F-Droid's rules as it stands. There are two apps: **Hearth** (`org.hearth.family`, phone) and **Hearth TV** (`org.hearth.family.tv`).

There are two ways to get them on F-Droid. You can do both.

## 1. The official F-Droid store (recommended)

F-Droid builds the apps itself from this repository and signs them with its own key, so you do not upload APKs. Everything it needs is already here:

| What | Where |
|---|---|
| Descriptions, icon, screenshots, changelog (phone) | `android/app/fastlane/metadata/android/en-US/` |
| Descriptions, icon, screenshot, changelog (TV) | `android/tv/fastlane/metadata/android/en-US/` |
| Build recipes to submit | `fdroid/org.hearth.family.yml`, `fdroid/org.hearth.family.tv.yml` |
| Version | `versionCode` / `versionName` in `android/app/build.gradle.kts` and `android/tv/build.gradle.kts` (both `1` / `1.0.0`) |

Steps:

1. **Tag the release** so F-Droid has a commit to build: `git tag v1.0.0 && git push --tags`. (Each later release: raise `versionCode`, change `versionName` to match, add `android/*/fastlane/.../changelogs/<versionCode>.txt`, then tag `vX.Y.Z`. F-Droid's bot notices the tag and adds the build.)
2. Fork <https://gitlab.com/fdroid/fdroiddata>.
3. Copy the two files from `fdroid/` into `metadata/` in your fork.
4. Check them with `fdroid lint org.hearth.family org.hearth.family.tv`, and optionally `fdroid build -v -l org.hearth.family` (needs [fdroidserver](https://f-droid.org/docs/Installing_the_Server_and_Repo_Tools/)).
5. Open a merge request. Reviewers may ask for small changes. Review usually takes a few weeks.

If the reviewers prefer, they can move the fastlane folders to the repository root. The recipes need no other change.

What the build does: it runs `android/sync-web.sh` (copies `web/` into the app's assets), then Gradle builds the release APK. The only network use is downloading Gradle and the Android build plugin.

## 2. Your own F-Droid repository

Host your own repo (any web server or the CasaOS box) and people add its address in F-Droid. You sign the APKs with your own key, and updates are as fast as you publish them.

1. Create a signing key once and keep it safe. **Losing it means everyone has to uninstall and reinstall.**
   ```bash
   keytool -genkeypair -v -keystore hearth-release.jks -alias hearth -keyalg RSA -keysize 4096 -validity 36500
   ```
2. Build signed release APKs (see [android.md](android.md) for the `HEARTH_KEYSTORE` variables):
   ```bash
   cd android && ./sync-web.sh && ./gradlew assembleRelease
   ```
3. Put the two APKs in `repo/` of a folder set up with `fdroid init`, then `fdroid update --create-metadata` and upload the `repo/` folder to your web server. Keep the repo key separate from the app key.
4. In the F-Droid app: Settings, Repositories, add your address.

Never commit the `.jks` file or its passwords. `.gitignore` already blocks `*.jks` and `*.keystore`.

## Checked

- `./gradlew clean assembleRelease` builds both APKs from a clean tree with no signing key (`app-release-unsigned.apk`, `tv-release-unsigned.apk`).
- Short descriptions are under 80 characters; screenshots and icon are PNG.
- Not yet run: `fdroid lint` and an F-Droid test build (needs fdroidserver, which is not installed here).
