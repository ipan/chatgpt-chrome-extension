# ChatGPT Chrome Extension Repository Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish `chatgpt-chrome-extension` as the canonical local repository for the Chrome extension, retaining the macOS client and PoC evidence as references.

**Architecture:** Promote the existing PoC extension project files to the new repository root as the only maintained extension implementation. Keep native macOS source and PoC assessment documents under `references/`; leave both source directories unchanged.

**Tech Stack:** TypeScript, Node.js 24.22.2, npm, Vite, Vitest, Playwright, Chrome Manifest V3, SwiftUI/Xcode source retained as reference.

**Spec:** `docs/superpowers/specs/2026-11-01-chatgpt-chrome-extension-repository-design.md`

## Global Constraints

- The source folders remain untouched.
- The root implementation remains the single source of extension code.
- No remote URL is available in either source repository; do not publish or configure a remote.
- Do not broaden permissions or claim live ChatGPT compatibility beyond recorded evidence.
- Do not copy generated output, test results, installed dependencies, OS metadata, or nested `.git` directories.

---

### Task 1: Promote the PoC extension project into the repository root

**Files:**
- Copy from `/Users/ivan.pan/Github/chatgpt-project-recents/`: `src/`, `tests/`, `scripts/`, `public/`, `README.md`, `popup.html`, `package.json`, `package-lock.json`, `.tool-versions`, `playwright.config.ts`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, and `.gitignore`.
- Exclude `.git/`, `node_modules/`, `dist/`, `dist-test/`, `test-results/`, and `.DS_Store`.

- [ ] Copy only the named implementation and configuration files into `/Users/ivan.pan/Github/chatgpt-chrome-extension/`.
- [ ] Check the copied file tree against the listed allowlist; ensure excluded generated and nested Git paths are absent.

### Task 2: Retain prior PoC and macOS work as references

**Files:**
- Create `references/poc/FEASIBILITY.md` from `chatgpt-project-recents/FEASIBILITY.md`.
- Create `references/poc/MACOS_MIGRATION.md` from `chatgpt-project-recents/MACOS_MIGRATION.md`.
- Create `references/chatgpt-gui/ChatGPTMac/` from `chatgpt-gui/ChatGPTMac/`.
- Create `references/chatgpt-gui/plan-prompt.md` from `chatgpt-gui/plan-prompt.md`.
- Update `references/chatgpt-gui/ChatGPTMac/README.md` build instructions to run from the archived reference root.

- [ ] Copy these named references without copying either source repository's `.git/` directory or generated build state.
- [ ] Update the copied macOS README's working-directory guidance so its Xcode commands resolve under `references/chatgpt-gui/`.
- [ ] Verify that both source directories are unchanged and that the new reference paths exist.

### Task 3: Establish official extension project identity and clean install guidance

**Files:**
- Modify root `README.md`.
- Modify `package.json` and `package-lock.json` to change the package identifier from `chatgpt-project-recents-filter` to `chatgpt-chrome-extension`.
- Modify root `.gitignore` if required to ignore `node_modules/`, `dist/`, `dist-test/`, `test-results/`, and OS metadata.

- [ ] Update the root README title, description, project paths, build/load-unpacked steps, and PoC framing to identify the official repository as the active extension project.
- [ ] Preserve limitations, approved-browser security guidance, minimal-permission description, and synthetic-versus-live verification distinction from the prior README and feasibility notes.
- [ ] Keep the package scripts and extension behavior unchanged; do not alter the production manifest permissions or supported host scope.

### Task 4: Verify the migrated extension and commit the result

**Files:**
- No new test source files; use the existing project checks and generated build output only.

- [ ] Install locked dependencies with the pinned Node version.
- [ ] Run `npm run typecheck`.
- [ ] Run `npm run test -- --run`.
- [ ] Run `npm run build` and inspect the emitted `dist/manifest.json` to confirm the existing ChatGPT-only match scope and `storage` permission.
- [ ] Run `npm run test:browser` to exercise the built production adapter in the existing local fixtures.
- [ ] Confirm generated paths remain ignored and reference folders are present.
- [ ] Commit the migrated repository content without adding a remote.
