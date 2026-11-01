# ChatGPT Chrome Extension Repository Design

## Goal

Create `chatgpt-chrome-extension` as the canonical repository for the Chrome extension that filters ChatGPT Project conversations from general Recents. Keep the macOS GUI work and the PoC evidence available as references, without maintaining a duplicate extension implementation.

## Current state

- `chatgpt-project-recents/` contains the extension implementation, test suites, build configuration, installation guidance, and feasibility record.
- `chatgpt-gui/ChatGPTMac/` contains the separate SwiftUI/WKWebView macOS client; `chatgpt-gui/plan-prompt.md` records its planning context.
- Both source directories have no commits and no Git remotes. Their files are untracked. The migration must leave these source directories unchanged.

## Repository layout

The new repository uses the existing extension project as its root application:

- Root `src/`, `tests/`, `scripts/`, manifest, package configuration, and TypeScript/Vite/Vitest/Playwright configuration remain the active extension implementation.
- The root README becomes the official extension overview, setup, build, test, and install guide. It must preserve the current limitation that this is not yet fully validated against all live ChatGPT behavior.
- PoC assessment and migration evidence are retained under `references/poc/`, including `FEASIBILITY.md` and `MACOS_MIGRATION.md`; the root implementation remains the single source of extension code.
- The macOS app and its project documentation are retained under `references/chatgpt-gui/`, including `ChatGPTMac/` and `plan-prompt.md`.
- Generated output, test results, installed dependencies, OS metadata, and nested `.git` directories are not copied: `dist/`, `dist-test/`, `test-results/`, `node_modules/`, `.DS_Store`, and source `.git/` folders.
- `.gitignore` is updated to exclude generated artifacts and local dependencies.

## Git and source safety

Initialize a new local Git repository named `chatgpt-chrome-extension`. The source folders remain untouched. No remote URL is available in either source repository, so this design does not publish to GitHub or configure a remote; the repository is prepared locally for later remote configuration.

## Verification

- Confirm the new repository contains the extension root and both reference areas, and does not contain generated outputs or nested Git metadata.
- Run the extension's typecheck, unit tests, build, and browser tests using the existing project scripts and required Node version.
- Smoke-check that the production build emits the unpacked extension and that its production manifest remains scoped to ChatGPT with the existing minimal permissions.
- Do not claim live ChatGPT compatibility beyond evidence already recorded in the feasibility assessment.

## Out of scope

- Rewriting extension behavior or broadening permissions.
- Porting or integrating the macOS app into the extension runtime.
- Publishing the repository, creating a remote, or releasing the extension to a store.
- Expanding live account testing or changing ChatGPT account data.
