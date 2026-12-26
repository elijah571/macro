# Macro

Macro is a mobile app for tracking calories and nutrition. It is built with Expo
and React Native. You can create an account, log meals, track water and weight,
plan meals, and see daily and weekly summaries. The app talks to the Macro API
backend over HTTPS.

## Related repository

The backend API that this app talks to lives in a separate repository:

- **Macro API (backend):** https://github.com/elijah571/macro-server/tree/master
- **Database model (ERD):** https://github.com/elijah571/macro-server/blob/master/docs/ERD.md
- **Backend architecture:** https://github.com/elijah571/macro-server/blob/master/docs/ARCHITECTURE.md

## Features

- Sign up, log in, email verification, and password reset
- Browse and search meals, and create custom meals with photos
- Food diary with daily totals and meal history
- Water tracking and weight tracking with trends and BMI
- Nutrition targets (calorie and macro goals) and a statistics dashboard
- Recipes and meal plans with a shopping list
- Reminders and push notifications
- Profile and account management, and an admin section for admin users

## Tech stack

- **Framework:** Expo (SDK 58) and React Native, with React 19.
- **Language:** TypeScript.
- **Navigation:** Expo Router (file-based routing under `src/app`).
- **State and data:** Redux Toolkit with RTK Query for API calls and caching.
- **Secure storage:** `expo-secure-store` for auth tokens on device.
- **Notifications:** `expo-notifications` for push.
- **Images:** `expo-image-picker`, uploaded to Cloudinary with a signature from the API.

## Project layout

```text
src/
├── app/          Screens and routes (Expo Router)
│   ├── meal/         Meal detail route
│   ├── meal-plan/    Meal plan detail route
│   └── recipe/       Recipe detail route
├── components/   Reusable UI components
├── context/      React context (diary and water state)
├── data/         Shared types and static data
├── hooks/        Custom hooks
└── services/     API client, store, config, and token storage
constants/        Theme and shared constants
assets/           Icons, splash, and images
download-site/    Static website for the public APK download
```

Key files in `src/services`:

- `api.ts` — the RTK Query API: endpoints, the response-envelope unwrap, and automatic token refresh.
- `store.ts` — the Redux store that holds the API cache.
- `config.ts` — reads `EXPO_PUBLIC_API_URL` (the backend base URL).
- `authTokens.ts` — secure token storage.
- `cloudinary.ts` — requests an upload signature and uploads images.

## Getting started

Requirements: Node.js, npm, and the Expo tooling. To run on a device, install
**Expo Go** or build a development client.

```bash
npm ci
npm start
```

Then open the app with Expo Go, an emulator, or a development build. You can also
start a platform directly:

```bash
npm run android
npm run ios
npm run web
```

## Connecting to a server

The app reads the backend base URL from `EXPO_PUBLIC_API_URL`. If it is not set,
`src/services/config.ts` falls back to the hosted production server. To use your
own local backend, set `EXPO_PUBLIC_API_URL` in an Expo `.env` file or your shell
before starting the app. Include the `/api/v1` path.

| Target | `EXPO_PUBLIC_API_URL` |
| --- | --- |
| Web or iOS simulator | `http://localhost:4001/api/v1` |
| Android emulator | `http://10.0.2.2:4001/api/v1` |
| Physical device | `http://<your-LAN-IP>:4001/api/v1` |

`EXPO_PUBLIC_API_URL` is public app configuration, not a secret. Never put
database, JWT, Cloudinary, or storage credentials in Expo variables or the app.
See the backend's integration guide for request and response details:
https://github.com/elijah571/macro-server/blob/master/docs/REACT_NATIVE_INTEGRATION.md

## State and API layer

The app uses Redux Toolkit with RTK Query. There is a single API slice in
`src/services/api.ts`, registered in the store in `src/services/store.ts`. The
base query does three things centrally:

- Attaches the access token as `Authorization: Bearer <token>`.
- Unwraps the backend's `{ success, message, data, meta }` envelope so each
  endpoint receives the raw `data` its type expects.
- On a `401`, refreshes the session once and retries the request. If the server
  rejects the refresh token, the app signs out; a network or server error keeps
  the session and lets the user retry.

## Secure token storage

Auth tokens are handled only in `src/services/authTokens.ts`. On native devices
they are kept in `expo-secure-store` (the encrypted keychain or keystore). On web,
where secure storage is not available, they fall back to `AsyncStorage`. Existing
sessions saved under the older storage keys are migrated on first read. The app
only ever holds the user's own tokens; it never stores backend secrets.

## Screenshots

> Screenshots are not included yet. Add device screenshots here before a public
> release. Place image files under `assets/` and link them in this section. Do
> not use mockups in place of real device screenshots.

## EAS builds

The app is built in the cloud with EAS. Build profiles are defined in
[`eas.json`](eas.json).

```bash
npm ci
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile development
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform android --profile production-apk
```

Or use the npm scripts `npm run build:android:development`,
`npm run build:android:preview`, and `npm run build:android:production`.
Development builds include the Expo development client. Preview and production
profiles create installable APKs. EAS stores the remote Android signing
credentials for repeat builds.

App configuration:

- App name: `Macro`
- Android package: `com.elijahdev10.macro`
- User-facing version: `expo.version` in [`app.json`](app.json)
- Android version code: managed remotely by EAS Build (`appVersionSource: remote`)
- Signing: EAS-managed Android credentials; keep the same remote keystore for
  every public release, or Android will reject upgrades over the installed app.

Keep the Android package identifier and signing key unchanged after the first
public APK. Update `expo.version` in `app.json` before each public release; the
website metadata is read from this file during the release workflow.

Before CI can make its first non-interactive production build, initialize Android
credentials once while logged into the linked Expo project:
`npx eas-cli@latest credentials --platform android`. Keep the credential in EAS
and do not commit keystore files.

## APK download page

The responsive static site in [`download-site/`](download-site/) hosts the public
APK download. It shows feature descriptions, install and FAQ guidance, a QR code
pointing to the current site address, and privacy and terms pages. It does not
claim to show real device screenshots.

Local preview:

```bash
cd download-site
npm ci
VITE_DOWNLOAD_BASE_URL=https://downloads.example.com npm run dev
```

`downloads.example.com` above is only an example; configure a domain you own.
Until a release manifest is published, or if it cannot be reached, the site
disables the download button and reports that downloads are unavailable.

### Release and hosting

Releases are published with GitHub Actions and Cloudflare R2:

1. Create a private Cloudflare R2 bucket for releases and a scoped R2 API token
   with write access only to that bucket. The workflow needs `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`, and `R2_ACCOUNT_ID` as secrets and `R2_BUCKET` as a
   variable.
2. Connect a Cloudflare-managed custom domain to the bucket and use that HTTPS
   origin as the `DOWNLOAD_BASE_URL` Actions variable. Do not use the
   development-only `r2.dev` URL for production.
3. Allow `GET` in the bucket CORS policy from the deployed website origin.
4. In **Settings → Environments**, create `production-release`, add required
   reviewers, and store the R2 secrets there. Keep `EXPO_TOKEN` as a secret with
   access only to this Expo project.
5. Enable GitHub Pages with **GitHub Actions** as the source. The site deploy uses
   the `github-pages` environment.
6. Set `download-site/public/site-config.json` `supportEmail` to a real mailbox
   before launch.

To publish a release: bump `expo.version` in `app.json`, run the **Build and
publish Android release** workflow, review the build, and approve the
`production-release` environment to upload the version-specific APK, update
`latest.apk`, publish `release.json`, and deploy the site. Version-specific APKs
are retained and the stable link stays the same between releases.

The site reads release info from `https://<DOWNLOAD_BASE_URL>/release.json`. The
permanent APK link is `https://<DOWNLOAD_BASE_URL>/latest.apk`, and the workflow
also keeps `releases/macro-v<version>.apk`.

## Validation

```bash
npm ci
npx expo config --type public
npx expo-doctor
npx tsc --noEmit
cd download-site && npm ci && npm run build
```

An EAS cloud build, physical-device APK install, upgrade install, website deploy,
and QR scan require the configured Expo, GitHub, and R2 accounts and a real
Android device. Check these during the first approved release; this repository
does not claim they have already happened.

## Troubleshooting

- **EAS build asks for credentials / CI says credentials are missing:** initialize
  and keep the EAS-managed Android keystore once before running CI.
- **Existing installation cannot update:** confirm the APK has package
  `com.elijahdev10.macro` and was signed with the same Android keystore as the
  installed release.
- **Website says download unavailable:** check the R2 `release.json`, the
  `DOWNLOAD_BASE_URL` variable, custom-domain status, and R2 `GET` CORS policy.
- **APK fails to install:** allow installs from the browser or file manager used
  to open the APK. Macro supports Android 7.0 (API 24) and later per Expo SDK 58.

## Author

Elijah Peter

## License

This repository includes an MIT [LICENSE](LICENSE) file.
