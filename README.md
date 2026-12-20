# Macro Android distribution

Macro is an Expo SDK 58 nutrition and calorie tracking app. This project includes EAS cloud build profiles, a static download website in `download-site/`, and a manually triggered release workflow that publishes a reviewed production APK to Cloudflare R2.

## App configuration

- App name: `Macro`
- Android package: `com.elijahdev10.macro`
- User-facing version: `expo.version` in `app.json`
- Android version code: managed remotely by EAS Build (`appVersionSource: remote`)
- Production API: the public `EXPO_PUBLIC_API_URL` used by the mobile client. It is public app configuration, not a secret. Never put database, JWT, Cloudinary, or storage credentials in Expo variables or the mobile app.
- Signing: EAS-managed Android credentials. Keep the same remote keystore for every public release or Android will reject upgrades over the installed app.

The Android package identifier and signing key must stay unchanged after the first public APK. EAS remote versioning increments `versionCode` for each production build. Update `expo.version` in `app.json` before starting each public release; the website metadata is read from this file during the workflow, so the displayed version matches the built app.

## Build profiles

```sh
npm ci
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production-apk
```

Or use the npm scripts `npm run build:android:development`, `npm run build:android:preview`, and `npm run build:android:production`. Development builds include the Expo development client. Preview and production profiles create installable APKs. EAS stores remote Android signing credentials for repeat builds.

Before CI can make its first non-interactive production build, initialize Android credentials once while logged into the linked Expo project. Run `npx eas-cli@latest credentials --platform android` and create/select the EAS-managed Android keystore. Keep the credential in EAS and do not commit keystore files. Verify the project link from `app.json` `extra.eas.projectId` belongs to the intended Expo account.

## Download website

The responsive static site is in `download-site/`. It includes the MACRO icon, feature descriptions matched to current app functionality, a QR code that points to the current site address, installation/FAQ guidance, and privacy/terms pages. It does not claim to show actual phone screenshots: no verified device screenshots are currently checked into this repository. The nutrition card is explicitly labelled illustrative.

Local preview:

```sh
cd download-site
npm ci
VITE_DOWNLOAD_BASE_URL=https://downloads.example.com npm run dev
```

`downloads.example.com` above is only an example; configure a domain you own. Until a release manifest is published, or if it cannot be reached, the website disables the download button and reports that downloads are unavailable. On iPhone, it explains that Android APKs cannot be installed there. A desktop visitor can share the QR code or open the page on an Android device.

### Website and object storage setup

1. Create a private Cloudflare R2 bucket for app releases. Generate a scoped R2 API token with write access only to this bucket. The GitHub workflow needs `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_ACCOUNT_ID` as secrets and `R2_BUCKET` as a variable.
2. Connect a Cloudflare-managed custom domain to the bucket, for example a downloads subdomain you own. Use that HTTPS origin as the GitHub Actions variable `DOWNLOAD_BASE_URL`. Do not use the development-only `r2.dev` URL for production.
3. Configure the bucket’s CORS policy to allow `GET` from the deployed download website origin. The site fetches `release.json` cross-origin; APK downloads are normal links. Use the website’s exact HTTPS origin, not `*`.
4. In GitHub repository **Settings → Environments**, create `production-release`, add required reviewers, and put `R2_BUCKET`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, and `R2_SECRET_ACCESS_KEY` there (the account ID and access keys are secrets). Set `DOWNLOAD_BASE_URL` as a repository Actions variable so both the approved publisher and Pages deploy can read it. The publish job cannot upload anything until an approver accepts it. Keep `EXPO_TOKEN` as an Actions secret with access only to this Expo project.
5. Enable GitHub Pages with **GitHub Actions** as the build/deploy source. The workflow uses the `github-pages` environment. Add an optional Pages custom domain through the repository’s Pages settings, configure DNS, and enable **Enforce HTTPS** when GitHub makes it available.
6. Set `download-site/public/site-config.json` `supportEmail` to a real support mailbox before public launch. The privacy and terms pages are useful starting points, not jurisdiction-specific legal advice; review them and make sure the contact address is accurate.
7. Deploy the website with the **Deploy Macro download website** workflow. It is also triggered by changes under `download-site/` on `main`.

The site’s release info is fetched from `https://<DOWNLOAD_BASE_URL>/release.json` in R2. The permanent APK link is `https://<DOWNLOAD_BASE_URL>/latest.apk`; the workflow also preserves `releases/macro-v<version>.apk`. The R2 objects are public read through the custom download domain, while R2 write credentials stay in the protected GitHub environment.

## Publish a production release

1. Test the app and bump `expo.version` in `app.json` (for example `1.0.0` to `1.0.1`). Commit the reviewed code. Do not change the Android package.
2. Open **Actions → Build and publish Android release → Run workflow** on the intended branch. Enter one release note per line. The workflow builds with EAS, downloads that just-completed build, checks the APK archive, confirms its package ID, reads its Android version code, and computes byte size and SHA-256.
3. Review the successful build job and artifact. The `production-release` environment then requires approval before the workflow writes anything to public storage.
4. Approve to upload the immutable version-specific APK, replace `latest.apk`, publish `release.json`, and deploy the site. The latest manifest is uploaded after the APK files so the website does not advertise a file before it exists.
5. Check the Actions run and test the resulting HTTPS URL on an Android device. Verify SHA-256 against the displayed manifest before installation.

The workflow does not run on every push and never promotes a build without an environment approval. Version-specific APKs are retained; the stable link remains unchanged between releases.

## Direct sharing and QR

Share the download website URL for the best experience: it shows release details, install steps, and the current QR code. You can also share `https://<DOWNLOAD_BASE_URL>/latest.apk` directly in WhatsApp, Telegram, email, or social posts. The QR is generated in the browser from the website’s current address, so it remains valid across APK releases and does not encode a temporary APK URL.

## Troubleshooting

- **EAS build asks for credentials / CI says credentials are missing:** initialize and retain the EAS-managed Android keystore once before running CI.
- **Existing installation cannot update:** check that the APK has package `com.elijahdev10.macro` and was signed with the same Android keystore as the installed release. Do not delete/recreate EAS credentials to fix a routine build issue.
- **Website says download unavailable:** check the R2 `release.json`, the `DOWNLOAD_BASE_URL` variable, custom-domain status, and R2 `GET` CORS policy. The browser console/network panel shows cross-origin failures.
- **R2 upload fails:** confirm the protected environment contains all R2 secrets, the bucket name matches, and its token allows writes to the bucket.
- **Page deploy fails:** enable GitHub Pages with Actions as the source and confirm the `github-pages` environment exists.
- **APK fails to install:** confirm Android allows installs from the browser/file manager used to open the APK. Macro supports Android 7.0/API 24 and later per Expo SDK 58.

## Validation

```sh
npm ci
npx expo config --type public
npx expo-doctor
npx tsc --noEmit
cd download-site && npm ci && npm run build
```

An EAS cloud build, physical-device APK installation, upgrade installation, public website deployment, and QR scan against the final custom domain require the configured Expo/GitHub/R2 accounts and real Android devices. They should be checked during the first approved release; this repository does not claim these external steps have already happened.
