# Development Roadmap

Incremental PR plan for Micro Journal. See [README.md](README.md) for setup and run instructions.

**Status key:** Merged · In progress · Planned

---

## Phase 1 — Foundation & Navigation

### PR #1 — Expo + TypeScript Foundation (Merged)

**Branch:** `setup/1-expo-foundation`

Initialize Expo, TypeScript, and Expo Router. Verify the application runs on an Android device using Expo Go.

### PR #2 — App Shell & Navigation (Merged)

**Branch:** `feature/2-app-shell-navigation`

Replace the Expo starter experience with a journal home screen, placeholder entry screen, basic Stack navigation, and system light/dark theme support.

### PR #3 — Journal Domain Model & Validation (Merged)

**Branch:** `feature/3-journal-domain`

Define the `JournalEntry` model, mood types, Zod validation schemas, and domain-level unit tests.

---

## Phase 2 — Offline-First Journal

### PR #4 — SQLite Persistence & Migrations (Merged)

**Branch:** `feature/4-sqlite-persistence`

Introduce Expo SQLite, database initialization, schema migrations, and a `JournalRepository` with typed CRUD operations and focused tests.

### PR #5 — Journal Entry Creation (Merged)

**Branch:** `feature/5-journal-entry-creation`

Connect the New Entry screen to domain validation and SQLite persistence: form input, mood selection, validate with `CreateJournalEntrySchema`, save via `JournalRepository`, navigate home on success. Wire a thin repository provider in the root layout (no service layer). Entry listing remains out of scope.

### PR #6 — Journal Entry Listing & Home Screen (Merged)

**Branch:** `feature/6-journal-entry-list`

Replace the home placeholder with a `FlatList` of persisted entries via existing `JournalRepository.findAll()` (newest first). Load on screen focus with `useFocusEffect`, including loading, empty, initial-error, and non-blocking refresh-error states. Completes the write → persist → read → display loop without a service layer.

### PR #7 — Journal Entry Detail & Deletion (Merged)

**Branch:** `feature/7-entry-detail-deletion`

Open an entry from Home via `/entry/[id]`, load with `findById`, show full content/mood/dates, and delete after native Alert confirmation. Return home so the listing refreshes. No service layer; editing remains out of scope.

### PR #8 — Entry Editing (Merged)

**Branch:** `feature/8-journal-entry-editing`

Implement entry editing, form validation for updates, keyboard handling, and navigation from the detail screen.

**Milestone:** Fully functional offline journal (create → list → view → edit → delete).

### PR #9 — TanStack Query Integration (Merged)

**Branch:** `refactor/9-tanstack-query-integration`

Introduce `@tanstack/react-query` as an in-memory cache and synchronization layer over SQLite. Migrate list/detail loading to `useQuery` and create/update/delete to `useMutation` with cache invalidation. Remove custom focus-reload and generation-counter lifecycle code without changing journal functionality. SQLite remains the source of truth; no network or cache persistence.

---

## Phase 3 — Security & Privacy

### PR #10 — Biometric Authentication (Merged)

**Branch:** `feature/10-biometric-authentication`

Integrate `expo-local-authentication`, detect biometric capabilities, show a lock screen that replaces journal routes until unlock, and re-lock on AppState background transitions. Biometrics unavailable → informative locked state (no silent bypass, no custom PIN). Access gate only—not database encryption. (Journal TanStack Query cache clearing on lock was added later on `security/12-database-encryption`.)

**Milestone:** Biometrically protected journal.

---

## Phase 4 — Polish & Encryption

### PR #12 — Database Encryption with SQLCipher (Merged)

**Branch:** `security/12-database-encryption`

Enable SQLCipher via `expo-sqlite`, manage the encryption key in `expo-secure-store`, unlock (or create) an encrypted database before repository initialization, and switch Android development to EAS Development Builds (`com.cariocaphil.microjournal`). Fresh encrypted DB on first launch — no Expo Go / plaintext migration. Also clear journal TanStack Query cache when biometric auth locks the UI (cancel in-flight queries, strip late cache writes while gated, refetch after unlock).

### PR #13 — CI/CD & Automated Quality Gates (Merged)

**Branch:** `ci/13-automated-quality-gates`

Add a GitHub Actions CI workflow on pull requests and pushes to `main`: reproducible `npm ci`, lint, TypeScript (`tsc --noEmit`), Jest in CI mode with LCOV coverage, and Codecov upload (soft-fail on upload errors). Document branch protection (required check **`quality`**), Codecov secrets, and device-only limits for SQLCipher / SecureStore / biometrics. No EAS builds, Play Store distribution, or release automation.

### PR #14 — Android App Distribution with EAS Build (In progress)

**Branch:** `release/14-android-distribution`

Configure and document standalone Android distribution via EAS Build: `preview` APK for Metro-free device installs, `production` AAB for future Play packaging, remote `versionCode` auto-increment, signing-key and application-ID update semantics, and a physical-device verification checklist. No Google Play publication, iOS distribution, EAS Update, or CI-triggered EAS builds.

### PR #15 — Dark Mode, Accessibility & UX (In progress)

**Branch:** `feature/15-dark-light-mode`

Extend the existing semantic theme with System/Light/Dark appearance preference (AsyncStorage), Settings UI, navigation/status-bar integration, and focused tests. Keep journal encryption and biometric auth unchanged. Broader keyboard/empty-state polish remains optional follow-up within this milestone.

**Milestone:** Privacy-focused offline journal.
