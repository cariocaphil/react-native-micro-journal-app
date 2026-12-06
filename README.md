# Micro Journal

[![CI](https://github.com/cariocaphil/react-native-micro-journal-app/actions/workflows/ci.yml/badge.svg)](https://github.com/cariocaphil/react-native-micro-journal-app/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/cariocaphil/react-native-micro-journal-app/graph/badge.svg)](https://codecov.io/gh/cariocaphil/react-native-micro-journal-app)

Offline-first personal journal app built with [Expo](https://expo.dev), TypeScript, and [Expo Router](https://docs.expo.dev/router/introduction/).

Development follows an incremental PR roadmap. Current focus: **PR #15 — Dark Mode, Accessibility & UX** (`feature/15-dark-light-mode`). See [ROADMAP.md](ROADMAP.md) for the full plan.

## Try the app on Android

Download the standalone APK. No Expo account, development environment, or internet connection is required to use the installed application (you only need network once to download the file).

Open this Expo build page on your Android device:

https://expo.dev/accounts/cariocaphil/projects/react-native-micro-journal-app/builds/5ea971e6-4315-4fe5-949d-77f17cc90598

Allow installation from the browser if prompted, then launch **Micro Journal**. No Metro or Expo Go is required afterward.

Each EAS build has a fixed URL. Publishing another preview creates a new URL — it does not change the previous one. After you share a newer preview, **manually update** this README link so visitors get the intended build.

## Requirements

- Node.js **22.13+** (see `.nvmrc`; Expo SDK 58 minimum)
- An [Expo](https://expo.dev) account for EAS cloud builds
- A physical Android device (Samsung Galaxy) or emulator to install APKs

**Expo Go is no longer sufficient.** SQLCipher requires a custom native binary (development client or standalone preview/production build).

## Application identity

| Platform | Identifier |
|----------|------------|
| Android package | `com.cariocaphil.microjournal` |
| iOS bundle ID | `com.cariocaphil.microjournal` |
| Display name | Micro Journal |
| User-facing version | `1.0.0` (`expo.version` in `app.json`) |

Keep the Android package ID stable across releases. See [Application updates and signing](#application-updates-and-signing) for how package ID and signing keys interact with journal data.

## EAS Build profiles

Configured in [`eas.json`](eas.json). Developer-facing Android `versionCode` is managed remotely (`cli.appVersionSource: "remote"`). Remote storage alone does **not** bump the version; `autoIncrement: true` on `preview` and `production` increments `versionCode` on each of those builds. The user-facing `version` in `app.json` stays manual.

| Profile | Artifact | Metro required? | Purpose |
|---------|----------|-----------------|---------|
| `development` | APK (`expo-dev-client`) | Yes | Day-to-day coding against a local bundler |
| `preview` | Standalone APK | No | Internal sideload on a physical device |
| `production` | Android App Bundle | No | Future Google Play packaging (not published in this PR) |

```bash
npm run eas:android:dev         # development client
npm run eas:android:preview     # standalone APK
npm run eas:android:production  # AAB (future Play; not required for device sideload)
```

## Standalone Android distribution (preview APK)

For end users, use [Try the app on Android](#try-the-app-on-android). The steps below are for developers building and distributing a new preview APK.

### Build your own preview APK

1. Install dependencies:

   ```bash
   npm install
   ```

2. Log in to EAS (one-time):

   ```bash
   npx eas-cli login
   ```

3. The project is already linked (`extra.eas.projectId` in `app.json`). Only run the following if you need to re-link or regenerate EAS config:

   ```bash
   npx eas-cli build:configure
   ```

4. Build the Android preview APK in the cloud:

   ```bash
   npm run eas:android:preview
   # or: npx eas-cli build --platform android --profile preview
   ```

   On first Android build, EAS CLI may prompt to generate and manage a keystore. Accept EAS-managed credentials for a consistent signing key across later preview/production builds. **Never commit** keystores, `credentials.json`, or signing secrets.

5. When the build finishes, open the Expo build page, download the APK (or use the install QR code), and sideload it on the device. Manually replace the URL under [Try the app on Android](#try-the-app-on-android) with the new build’s fixed link before sharing that preview with others.

6. Launch **Micro Journal** on the device. No Metro server is required.

### Application updates and signing

Journal data lives in the app sandbox as an encrypted SQLCipher database plus a SecureStore-backed encryption key. Update behavior depends on package ID and signing:

| Situation | Android behavior | Journal data |
|-----------|------------------|--------------|
| Different application ID | Treated as a **separate** app | Remains with the original installation (not migrated to the new app) |
| Same application ID, incompatible signing key | Update is **rejected** | Uninstalling the original app to install the new binary generally **deletes** local data (DB + SecureStore key) |
| Same application ID and compatible signing key | **In-place update** when `versionCode` increases | Encrypted DB and SecureStore key remain available to the updated binary |

Keep `com.cariocaphil.microjournal` and the same EAS-managed Android keystore for every preview/production release you expect to upgrade in place.

### Get started (EAS development build)

For local coding against Metro:

1. Follow steps 1–3 above (install, login, project link).
2. Build the development client:

   ```bash
   npm run eas:android:dev
   # or: npx eas-cli build --platform android --profile development
   ```

3. Install that APK on the device.
4. Start Metro targeting the development client:

   ```bash
   npm run start:dev-client
   # or: npx expo start --dev-client
   ```

5. Open the **Micro Journal** development build and connect to the bundler.

### Optional: local Android build

Only if Android Studio / SDK are already installed on your machine:

```bash
npx expo run:android --device
```

This is not required for the EAS preview or development-client workflows.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run test:ci   # non-interactive Jest + LCOV coverage (same as CI)
```

## Continuous integration

Every pull request targeting `main` and every push to `main` runs the **CI** workflow (`.github/workflows/ci.yml`):

1. Install dependencies with `npm ci` (lockfile-reproducible)
2. Lint (`npm run lint`)
3. TypeScript check (`npm run typecheck`)
4. Jest tests with coverage (`npm run test:ci`)
5. Upload LCOV to Codecov (best-effort — upload failures do **not** fail the job)

The required GitHub status check name is **`quality`**. Lint, typecheck, or test failures fail the job and should block merge once branch protection is enabled. No Android device, emulator, or EAS build is used in CI.

### Manual GitHub / Codecov setup

These steps are **not** stored in the repo and must be configured in GitHub / Codecov:

1. **Codecov** — Install the [Codecov GitHub App](https://github.com/apps/codecov) for the repository (or organization). For reliable uploads and PR comments, add a repository secret named `CODECOV_TOKEN` (upload token from the Codecov project settings).
2. **Branch protection / ruleset** — On `main`, require status checks to pass before merging and add **`quality`** as a required check. Failed lint, typecheck, or tests then prevent merge.
3. Badges above turn green after the first successful workflow run and Codecov receive coverage data.

### What CI does not verify

Automated Jest tests use mocks and `expo-sqlite-mock` / better-sqlite3. The following still require a physical device (or emulator) with a SQLCipher-enabled binary (development client or **preview APK**) — see [Manual verification](#manual-verification-samsung-galaxy--eas):

- Real SQLCipher on-disk encryption (availability + keyed open + unkeyed rejection)
- SecureStore / Android Keystore key persistence across process death
- Real biometric prompts (`expo-local-authentication`)
- End-to-end unlock → journal CRUD → relock on a SQLCipher-enabled binary
- Standalone preview launch without Metro
- In-place APK updates that preserve journal entries
- System / Light / Dark appearance switching and preference persistence after process death (see [Manual verification](#manual-verification-samsung-galaxy--eas) items 9–11)

CI does **not** run EAS builds or install APKs.

## Why SQLCipher

Journal entries may contain sensitive personal information. SQLCipher encrypts the SQLite database file at rest so that copying the app sandbox without the encryption key does not yield readable entries.

The development build starts with a **fresh encrypted database**. Journal entries created in Expo Go are not carried over (different app identity).

### Security layers (orthogonal)

| Layer | Responsibility |
|-------|----------------|
| Biometric auth | Gates access to the **UI** after the database is ready |
| SQLCipher | Encrypts **journal data on disk** |
| SecureStore | Stores the **database encryption key** (Android Keystore / iOS Keychain) |

Biometrics are not used to derive or gate the database key.

### Key management

- 32 random bytes from `expo-crypto`, stored as 64 lowercase hex characters in SecureStore
- Retrieved keys are validated against `/^[0-9a-f]{64}$/` before any SQLCipher statement
- A new key is created only when creating a brand-new database file
- If an encrypted database exists and the key is missing/invalid, the app fails closed (`missing_key`) and **does not** mint a replacement key
- Key material and key-bearing SQL are never logged

### Encryption vs SQLCipher availability

- `PRAGMA cipher_version` proves the **native build** includes SQLCipher
- After creating a new encrypted database, the app verifies the **file** cannot be read without the correct key
- Unexpected **plaintext** database files fail closed (`plaintext_unsupported`) — they are not migrated, overwritten, or deleted
- Jest uses better-sqlite3 (`expo-sqlite-mock`) and **cannot** prove on-disk encryption — only a SQLCipher-enabled native binary (development client or preview/production) can

### Schema migrations

After a successful unlock, the existing `PRAGMA user_version` migration runner in `src/database/migrations.ts` applies pending schema changes. Encryption does not replace that mechanism.

### Android backup

`android.allowBackup` is `false` so Android Auto Backup does not restore an encrypted database without its SecureStore key. SecureStore’s own backup exclusion remains enabled as defense in depth.

## Domain model

Journal concepts live under `src/domain/journal/` and stay independent of UI and persistence.

**`JournalEntry`** fields:

| Field | Rules |
|-------|--------|
| `id` | Non-empty string |
| `content` | Trimmed, non-empty, max 500 characters |
| `mood` | One of `great`, `good`, `okay`, `bad`, `awful` |
| `createdAt` / `updatedAt` | ISO 8601 datetimes (including timezone offsets); `updatedAt` must not precede `createdAt` (compared as instants) |

**`CreateJournalEntryInput`** / **`UpdateJournalEntryInput`** validate `content` and `mood` only. IDs and timestamps are assigned by the persistence layer when creating or updating.

## Local persistence

SQLite remains the source of truth. With PR #12 the default database is SQLCipher-encrypted in development/production builds.

| Topic | Detail |
|-------|--------|
| Library | `expo-sqlite` with `useSQLCipher: true` (requires a custom native binary) |
| Database file | `micro-journal.db` under Expo’s default SQLite directory |
| Initialization | `initializeJournalDatabase()` → unlock or create → WAL → schema migrations → repository |
| Migrations | `PRAGMA user_version` + ordered migrations in `src/database/migrations.ts` |
| Repository | `createJournalRepository(db)` — unchanged CRUD API |

Persistence unit tests use **`expo-sqlite-mock`** / better-sqlite3. That backend is **not** SQLCipher; encryption behavior must be verified on a native build.

## Data lifecycle (TanStack Query)

[`@tanstack/react-query`](https://tanstack.com/query) is an in-memory cache over the repository. It does **not** talk to a network and does **not** persist its cache.

When biometric authentication gates the UI (`status !== 'unlocked'`), journal query cache entries are cancelled and removed so previously fetched plaintext entries are not kept in the TanStack cache while locked. After a successful unlock, journal screens remount and fetch again from the encrypted database.

Clearing the Query cache reduces plaintext exposure in that cache, but it does **not** guarantee complete process-memory erasure and does **not** close the open SQLCipher database connection.

## Manual verification (Samsung Galaxy + EAS)

These checks are **physical-device** (or emulator) procedures. They are separate from automated Jest / CI (`quality`). Prefer verifying on a **preview** APK for Metro-free distribution; a development-client APK is acceptable for security/CRUD checks when Metro is available.

### Installation and runtime

1. Install the preview APK (`com.cariocaphil.microjournal`) and launch it with Metro and Expo Go **stopped** / unavailable.
2. Confirm biometric unlock works after the database is ready; when biometrics are unavailable, the informative lock state appears (no silent bypass, no custom PIN).
3. Create, edit, and delete journal entries.
4. Force-quit and reopen — entries persist.
5. Reboot the device and reopen — entries persist.
6. Enable airplane mode — create/list/edit/delete still work offline.
7. Confirm UI strings still follow the active locale (i18n).
8. Background the app until it locks; unlock again successfully.
9. In **Settings → Appearance**, switch System / Light / Dark and confirm the UI, navigation chrome, status bar, and biometric lock update immediately.
10. With Appearance set to **System**, change the Android system dark/light setting and confirm the app follows it.
11. Set an explicit Light or Dark preference, force-quit, and reopen — the preference persists.

### SQLCipher encryption (PR #12 invariants)

`PRAGMA cipher_version` alone proves SQLCipher is **available** in the binary — not that the journal file is encrypted. Verify all three:

1. **Availability** — the standalone build includes SQLCipher (`cipher_version` present on a SQLCipher-enabled binary).
2. **Keyed open** — normal app use opens the journal database with the SecureStore-backed encryption key (entries load and save).
3. **Unkeyed rejection** — an independent connection without the key cannot read the database file (same invariant as the app’s post-create unkeyed probe). Missing/invalid key fails closed with Retry and does **not** wipe data.

### In-place update

1. Create entries on the installed preview build.
2. Build and install a newer preview APK with the **same** application ID, a **compatible** signing key, and a higher `versionCode` (remote + `autoIncrement` on `preview`).
3. Confirm existing entries still unlock and appear after the update.

### Expo Go upgrade limitation

Expo Go and `com.cariocaphil.microjournal` are different apps. Journal data created in Expo Go is **not** transferred. Treat first install of the development or preview binary as a fresh journal.

## Project structure

| Path | Role |
|------|------|
| `src/app/` | Expo Router screens and layouts only |
| `src/auth/` | Biometric capability + lock provider |
| `src/components/` | Shared UI components |
| `src/constants/` | Semantic theme color tokens and spacing |
| `src/theme/` | Appearance preference (System/Light/Dark), AsyncStorage persistence |
| `src/database/` | SQLite/SQLCipher init, key management, migrations, repository |
| `src/domain/` | Domain models and Zod validation |
| `src/hooks/` | Screen/data hooks |
| `src/journal/` | Journal helpers, query keys, and colocated tests |
| `src/i18n/` | Translations |

## Appearance

The app follows the device appearance by default (`userInterfaceStyle: automatic`). Users can override to Light or Dark in **Settings**. The preference is stored in AsyncStorage (not the encrypted journal database). `Appearance.setColorScheme` applies the choice so React Native’s `useColorScheme`, navigation chrome, and native dialogs stay aligned.

## Known limitations

- No cloud sync or remote backup of journal contents
- Android Auto Backup disabled for this app
- Missing encryption key with an encrypted DB present is not recoverable by the app
- Unexpected plaintext DB files are refused (not migrated)
- Jest / CI cannot certify SQLCipher encryption, SecureStore Keystore behavior, or real biometric hardware
- Codecov upload is best-effort in CI (`fail_ci_if_error: false`); missing `CODECOV_TOKEN` does not fail quality gates
- Some Android 12+ OEMs may still allow limited device-to-device transfers despite `allowBackup=false`
- Biometric lock clears the TanStack Query journal cache but does not wipe all process memory or close the open database connection
- Google Play publication, iOS distribution, EAS Update / OTA, and CI-triggered EAS builds remain out of scope for current distribution
- EAS-managed signing credentials are not stored in this repository; losing or rotating the keystore without a matching update path can block in-place upgrades

## Learn more

- [Expo Router](https://docs.expo.dev/router/introduction/)
- [Expo SQLite / SQLCipher](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/)
- [EAS Build / eas.json](https://docs.expo.dev/build/eas-json/)
- [App version management](https://docs.expo.dev/build-reference/app-versions/)
- [Internal distribution builds](https://docs.expo.dev/tutorial/eas/internal-distribution-builds/)
- [Development builds](https://docs.expo.dev/develop/development-builds/introduction/)
- [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview)
- [GitHub Actions](https://docs.github.com/en/actions)
- [Codecov](https://docs.codecov.com/)
