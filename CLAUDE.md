# Dependencies

- Both `yarn.lock` and `package-lock.json` are committed and flagged by Dependabot. Keep both in sync: after changing `package.json`, run `npm install --package-lock-only --ignore-scripts` and `yarn install --ignore-scripts`, then confirm `yarn install --frozen-lockfile` passes.
- `tar` is a transitive build-time dep of `@expo/cli`. It is pinned via both `overrides` (npm) and `resolutions` (yarn) in `package.json`; change them together. Security fixes for tar require 7.x (6.x is not patched).
- `sharp-cli` is not used in code; keep it on a version whose `sharp` is patched (currently `^6.1.0` → sharp 0.35.4).
- Check `npm audit` after dependency changes. Expo 46 is old; many remaining advisories need an Expo major upgrade.

## Pull requests

- No pull requests. I'm the only programmer here, so never open, offer or suggest a PR. When work is ready, commit it, and push when I say.
