# Micro Journal

Offline-first personal journal app built with [Expo](https://expo.dev), TypeScript, and [Expo Router](https://docs.expo.dev/router/introduction/).

Development follows an incremental PR roadmap. Current focus: **PR #12 — Database Encryption with SQLCipher**. See [ROADMAP.md](ROADMAP.md) for the full plan.

## Requirements

- Node.js (current LTS recommended)
- An [Expo](https://expo.dev) account for EAS cloud builds
- A physical Android device (Samsung Galaxy) or emulator to install the development build APK

**Expo Go is no longer sufficient.** SQLCipher requires a custom native binary.

## Application identity

| Platform | Identifier |
|----------|------------|
| Android package | `com.cariocaphil.microjournal` |
| iOS bundle ID | `com.cariocaphil.microjournal` |

These identifiers are permanent. Changing them later installs a different app and orphans local journal data.

## Get started (EAS development build — primary)

1. Install dependencies:

   ```bash
   npm install --legacy-peer-deps
   ```

2. Log in to EAS (one-time):

   ```bash
   npx eas-cli login
   ```

3. Link the project / create the EAS project if prompted:

   ```bash
   npx eas-cli build:configure
   ```

4. Build the Android development client in the cloud:

   ```bash
   npm run eas:android:dev
   # or: npx eas-cli build --platform android --profile development
   ```

5. Install the APK on your Samsung Galaxy (QR code from the EAS build page, or download + sideload).

6. Start the Metro bundler targeting the development client:

   ```bash
   npm run start:dev-client
   # or: npx expo start --dev-client
   ```

7. Open the **Micro Journal** development build on the device and connect to the bundler.

### Optional: local Android build

Only if Android Studio / SDK are already installed on your machine:

```bash
npx expo run:android --device
```

This is not required for the primary EAS workflow.

## Checks

```bash
npx tsc --noEmit
npm run lint
npm test
```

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
- Jest uses better-sqlite3 (`expo-sqlite-mock`) and **cannot** prove on-disk encryption — only a SQLCipher-enabled development build can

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
| Library | `expo-sqlite` with `useSQLCipher: true` (requires a development build) |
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

1. Install the EAS development build APK (`com.cariocaphil.microjournal`).
2. Create several journal entries; force-quit and reopen — entries persist.
3. Confirm biometric lock/unlock still works after the database is ready.
4. Confirm the app starts with SQLCipher enabled (`cipher_version` present in a SQLCipher build).
5. Recovery: missing/invalid key shows a non-destructive error with Retry; data is not wiped.
6. App update: install a newer development build over the same package — encrypted DB still unlocks.

### Expo Go upgrade limitation

Expo Go and the development build are different apps. Journal data created in Expo Go is **not** transferred into `com.cariocaphil.microjournal`. Treat the development build as a fresh install.

## Project structure

| Path | Role |
|------|------|
| `src/app/` | Expo Router screens and layouts only |
| `src/auth/` | Biometric capability + lock provider |
| `src/components/` | Shared UI components |
| `src/constants/` | Theme tokens and shared constants |
| `src/database/` | SQLite/SQLCipher init, key management, migrations, repository |
| `src/domain/` | Domain models and Zod validation |
| `src/hooks/` | Screen/data hooks |
| `src/journal/` | Journal helpers, query keys, and colocated tests |
| `src/i18n/` | Translations |

## Known limitations

- No cloud sync or remote backup of journal contents
- Android Auto Backup disabled for this app
- Missing encryption key with an encrypted DB present is not recoverable by the app
- Unexpected plaintext DB files are refused (not migrated)
- Jest cannot certify SQLCipher encryption
- Some Android 12+ OEMs may still allow limited device-to-device transfers despite `allowBackup=false`
- Biometric lock clears the TanStack Query journal cache but does not wipe all process memory or close the open database connection

## Learn more

- [Expo Router](https://docs.expo.dev/router/introduction/)
- [Expo SQLite / SQLCipher](https://docs.expo.dev/versions/latest/sdk/sqlite/)
- [Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/)
- [Development builds](https://docs.expo.dev/develop/development-builds/introduction/)
- [TanStack Query](https://tanstack.com/query/latest/docs/framework/react/overview)
