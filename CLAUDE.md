# Dependencies

- Both `yarn.lock` and `package-lock.json` are committed and flagged by Dependabot. Keep both in sync: after changing `package.json`, run `npm install --package-lock-only --ignore-scripts` and `yarn install --ignore-scripts`, then confirm `yarn install --frozen-lockfile` passes.
- `tar` is a transitive build-time dep of `@expo/cli`. It is pinned via both `overrides` (npm) and `resolutions` (yarn) in `package.json`; change them together. Security fixes for tar require 7.x (6.x is not patched).
- `sharp-cli` is not used in code; keep it on a version whose `sharp` is patched (currently `^6.1.0` → sharp 0.35.4).
- Check `npm audit` after dependency changes. Expo 46 is old; many remaining advisories need an Expo major upgrade.

# Firebase (project `triplea-63044`)

- Shifts are one doc per day at `HoursWorked/{YYYY-MM-DD}`; the old `Data/HoursWorked` doc is read once for history; this app never writes it, but the rules keep it writable for old builds.
- Only emails with a doc in `ApprovedWorkers/{lowercase email}` can read or save hours. Add or remove workers in the Firebase console (Firestore). 6 are approved as of 2026-12-06.
- `firestore.rules` is only a record of what's live: edit it, then paste and publish it in the console (Firestore > Rules). Pushing does not deploy it.
- Rules tests (20 cases, emulator): `scripts/test-rules.mjs`, usage in its header. Run them before publishing any rules change.
- Not done: emails aren't verified at sign-up, admin is chosen by display name (`Data/AdminUsers`), approved workers can edit anyone's shifts, `.eslintrc.js` is invalid so lint can't run.

# Testing on web

- Local test: `npx firebase-tools@13 emulators:start --only auth,firestore --project triplea-63044`, then `node scripts/seed-emulators.mjs`, then `USE_FIREBASE_EMULATORS=1 NODE_OPTIONS=--openssl-legacy-provider npx expo start --web` (needs Java; test logins are in the seed script). The splash screen waits for location permission (15 s tries, retried every 5 s); Chrome on this Mac gets no fix, so stub `navigator.geolocation` in the page.

## Pull requests

- No pull requests: I'm the only programmer here. When work is done, commit and push it without asking.
