# ChatGPT Chrome Extension — Project-aware Recents

This repository is the maintained Chrome/Chromium Manifest V3 extension for hiding verified Project conversations from general ChatGPT Recents. Its live adapter treats `/g/g-p-…/c/…` routes as affirmative Project evidence; ordinary `/c/…` routes remain `UNKNOWN`. Full acceptance remains **PARTIALLY FEASIBLE**: the original live DOM smoke run used mocked Chrome APIs, and the user-reported outer-row correction still needs post-reload live confirmation. See the [PoC feasibility assessment](./references/poc/FEASIBILITY.md) for evidence and limitations.

## Browser-first deployment

Use this extension in the existing company-approved Chrome/Chromium browser profile where ChatGPT Enterprise sign-in works. The separate SwiftUI/WKWebView client was rejected by Microsoft Entra Conditional Access (53003) with no device identity presented; embedded browser navigation permissions cannot supply that managed-browser identity. The extension does not implement, intercept, or transfer authentication: the browser performs the normal OpenAI/Microsoft SSO flow and remains subject to company policy.

This is the active deployment approach. The macOS client's source is retained under [`references/chatgpt-gui/`](./references/chatgpt-gui/); PoC assessment and migration notes are retained under [`references/poc/`](./references/poc/). Do not create a fresh unmanaged browser profile or disable organization security controls to install the extension. If developer-mode extensions are restricted, request IT-approved extension deployment.

## Build

Requirements: Node.js 24.22.2 (pinned in `.tool-versions`), npm, and Chromium for Playwright.

```sh
asdf install
npm install
npx playwright install chromium
npm run typecheck
npm run test -- --run
npm run build
npm run test:browser
```

`npm run build` creates `dist/`, an unpacked production extension. The production manifest targets only `https://chatgpt.com/*`, uses the `storage` permission, and has no backend/API permissions. `npm run test:browser` creates a temporary `dist-test/` copy that adds the localhost fixture host; do not distribute that test copy as the production extension.

## Install in the approved browser profile

1. Build from this repository with `npm run build` (or `asdf exec npm run build` to explicitly use the pinned Node version).
2. In the **existing company-approved profile** where ChatGPT sign-in works, open `chrome://extensions` for Chrome, `edge://extensions` for Edge, or the equivalent Chromium extensions page. Automated fixture tests use Chromium; branded-browser policy and live compatibility require separate validation.
3. Enable **Developer mode**, if permitted by company policy.
4. Choose **Load unpacked** and select this repository's `dist/` directory. Select `dist/`, not `dist-test/`.
5. Reload an existing ChatGPT tab, or open `https://chatgpt.com`, and sign in through the browser's normal SSO flow if needed.
6. Pin **ChatGPT Project Recents** from the browser's Extensions menu. Open its popup and check filtering is enabled and the sidebar is supported. An unsupported layout remains visible rather than guessing membership.
7. Confirm Project-route conversations are hidden only from general Recents, while ordinary/unknown rows remain visible. Turn filtering off to confirm those rows return.

After subsequent builds, use **Reload** on the extension's entry, then reload the ChatGPT tab. You do not need to quit the browser. To remove the local UI modification, disable or remove the extension and reload ChatGPT.

The current adapter hides verified Project-context routes in the observed Recents structure, keeps unknown rows visible, and fails open if the structure changes. Ordinary `/c/…` routes are not treated as standalone without affirmative absence evidence. The production manifest only grants `https://chatgpt.com/*` access and `storage`; no OpenAI or Microsoft sign-in-host permissions are required.

For the observed draggable `role="listitem"` layout, the adapter hides the validated single-conversation outer row, including its generated `::after` separator, rather than leaving an empty wrapper behind. Older inner `role="group"` layouts remain supported. Broad wrappers containing multiple links and the Recents root are not hidden. Disabling filtering restores the original row and separator layout.

## Synthetic browser tests

`npm run test:browser` builds the extension, creates `dist-test/` with localhost-only test access, starts a local fixture server, and runs Playwright against the real built extension. The localhost fixtures use explicit `data-recents-fixture` annotations. A separate locally fulfilled `https://chatgpt.com` fixture exercises the production adapter and outer-row separator geometry without sending a request to the live website; it does not prove live compatibility.

Unit tests cover evidence conflicts, expiry, explicit standalone evidence, unknown/collapsed/lazy-unseen items, identity-based matching, reversible hiding, moved/duplicate row marker reconciliation, row insertion/reuse, unsupported structures, duplicate initialization, persisted BFCache restoration with current preferences, debouncing, teardown, and preference/status rendering. Playwright covers fixture filtering, Project-list preservation, standalone and unknown visibility, dynamic insertion, toggle restoration without reload, local preference changes across two tabs, simulated Work navigation, and unsupported-structure fail-open behavior.

## Manual live validation

Use an already-authenticated browser session; this extension does not automate sign-in. The initial live adapter smoke run used mocked Chrome APIs. The user subsequently reported loading the unpacked extension in Chrome and supplied an Elements screenshot showing outer listitem separators left behind by inner-group hiding. The rebuilt correction passed automated geometry checks; it still needs confirmation after reloading the extension and live page. Inspect popup status and confirm that unknown rows remain visible. Do not create, move, rename, archive, or delete account conversations without separate explicit approval. Do not use undocumented APIs, inspect authentication secrets, or infer standalone membership from an absent/collapsed Project list.

If ChatGPT changes its Recents boundary or route patterns, the adapter should report unsupported and fail open. Record the observed URL shape, evidence source, limitations, and regression behavior in [`references/poc/FEASIBILITY.md`](./references/poc/FEASIBILITY.md).
