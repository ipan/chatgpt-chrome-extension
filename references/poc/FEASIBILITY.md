# Feasibility assessment

## Decision: PARTIALLY FEASIBLE

The authenticated ChatGPT page exposed Project-context conversation routes inside its rendered Recents panel, and the production content bundle successfully hid those rows in a reversible live DOM smoke run. This demonstrates that the observed route signal can support automatic presentational filtering on the inspected page state.

This does **not** establish full acceptance. The original live smoke run used temporary mocked Chrome APIs; the user has since reported loading the unpacked extension in Chrome and supplied layout feedback. Ordinary `/c/<id>` links remain `UNKNOWN`, so verified standalone classification is unavailable. Search, direct-link navigation, Work, cloud synchronization, the full set of dynamic account scenarios, and post-reload live verification of the separator-gap correction remain unverified.

## A. Verified findings

### Direct live observations

- The authenticated page was on `https://chatgpt.com/` and rendered a unique button whose visible label was `Recents` and whose `aria-expanded` state was `true`.
- The Recents section had one directly observed two-child boundary: the first branch contained the Recents button; the second contained conversation rows. Each recognized conversation link was inside a `role="group"` row containing one conversation anchor.
- On the inspected Project conversation page, the Recents panel contained 30 recognized conversation route entries: 22 with path shape `/g/g-p-…/c/…` and 8 with path shape `/c/…`. The 22 Project-context links had distinct conversation identities in that scan. No raw titles or IDs are included here.
- The `/g/g-p-…/c/…` path shape was directly observed in the Recents panel and used as affirmative Project evidence. Plain `/c/…` routes were not treated as standalone.
- A live `Projects` control was observed with `aria-expanded`; clicking it changed that state. Project-route link counts and hidden-ancestor counts did not change during the observed collapsed/expanded interval. This does not establish complete project-list loading or virtualization behavior.
- The visible link counts differed across page states (15 entries in an earlier page state; 30 in the later Project conversation state). The cause was not established; this is not proof of virtualization or lazy loading.

### Live production-bundle smoke run

- Executed the built `dist/content.js` against the signed-in page’s live DOM with a temporary in-page mock for `chrome.storage` and `chrome.runtime`; injected the built `dist/content.css` for the smoke run.
- The production classifier/filter reported `PROJECT: 22`, `UNKNOWN: 8`, `STANDALONE: 0`; all 22 Project-route rows had the extension marker and computed `display: none`, while all 8 ordinary `/c/` rows remained visible.
- Cleanup called the content controller teardown and removed the temporary stylesheet. The observed post-cleanup state had zero extension markers, no smoke stylesheet, and no temporary controller state.
- This was a live DOM/content-bundle test, **not** an extension installed in Chrome’s isolated content-script world. The Chrome APIs were mocked. Popup messaging, real `chrome.storage` events on the authenticated page, and the unpacked-extension installation path remain unverified live.
- No conversation message body was queried or persisted. No ChatGPT conversation was created, moved, renamed, archived, or deleted. No private endpoint, credential, or token was accessed.

### Automated evidence

- Vitest: 34 tests passed across classifier, live/synthetic adapters, filter, controllers, singleton initialization, BFCache recovery, preferences, popup rendering, and safe reversible listitem targeting.
- Playwright: 3 tests passed against the built extension. Two use explicit synthetic localhost annotations. The third locally fulfills a ChatGPT-origin page to exercise the production adapter: 12 hidden inner groups originally left 12 pixels of listitem separators; hiding validated outer rows reduces that residual gap to zero, and disabling filtering restores the 396-pixel original span. Project-list/search copies remain visible. No live request is made by that fixture.
- `npm run typecheck` passed. `npm run test:browser` rebuilt the production package before Playwright.
- The production manifest targets only `https://chatgpt.com/*` and requests `storage`; localhost access is added only to `dist-test/manifest.json`.

## B. Classification reliability

| Rendered evidence | Classification | Reliability / limitation |
|---|---|---|
| Recents anchor path `/g/g-p-…/c/<conversation-id>` | `PROJECT` | Affirmative Project-context route observed in the live Recents panel. Identity is normalized to `/c/<conversation-id>`; titles are not used. |
| Recents anchor path `/c/<conversation-id>` | `UNKNOWN` | Observed ordinary conversation route, but it does not prove absence from every Project. Remains visible. |
| Other `/g/…/c/…` route, external origin, changed route shape, ambiguous Recents boundary, or collapsed Recents section | `UNKNOWN` or unsupported | Fail open; no row is hidden on unrecognized evidence. |

The adapter locates the unique exact `Recents` button, requires `aria-expanded="true"`, and searches for the uniquely observed sibling content panel. It accepts recognized same-origin conversation links and targets a single-conversation outer `role="listitem"` when available, otherwise the inner `role="group"`. It never hides the Recents root or a multi-conversation ancestor. The project route prefix is affirmative membership evidence; list absence is never used to infer standalone status.

Evidence records identity, source, page URL, observation time, and reason. Membership is in-memory only. A scan reconciles markers against current Recents rows, removes markers from rows moved into Projects/search, and fails open when the structure is unsupported. The controller observes `aria-expanded` and content changes; collapsing Recents invalidates hiding and restores markers.

## C. Cloud synchronization and server state

The extension changes presentation only: it sets/removes an extension-owned DOM attribute, applies extension CSS, and stores preferences through `chrome.storage.local`. It contains no conversation-content storage, network client, backend endpoint calls, or server mutation path. Extension preferences do **not** automatically sync through ChatGPT.

The live smoke run changed only local DOM/CSS and fully removed those changes before completion. Official ChatGPT cloud persistence/synchronization was not tested before and after the smoke run; no cloud-sync claim is made.

## D. Dynamic scenario status

| Scenario | Fixture evidence | Live ChatGPT evidence |
|---|---|---|
| Open/close sidebar | Controller mutation tests and replacement fixtures | Not tested live |
| Expand/collapse Projects | Collapsed/lazy-unseen memberships remain `UNKNOWN` | The `Projects` button toggled `aria-expanded`; observed route-link counts did not change. Full lazy/virtualized behavior remains unverified. |
| Create standalone / create Project conversation | Synthetic rows only | Not performed; no account mutations authorized |
| Move standalone into Project / move Project out | Conflict and row-reuse fail-open tests; no app controls | Not performed; no account mutations authorized |
| Rename conversation | Not modeled | Not tested |
| Delete/archive conversation | Not modeled | Not performed; no account mutations authorized |
| Refresh page | Extension reinjection on fixture navigation | Not tested live |
| Browser back/forward | Persisted `pagehide`/`pageshow` recovery reinitializes listeners and applies current stored preferences | Not tested live |
| Chat / Work navigation | Simulated Work fixture | Not tested live |
| Multiple tabs | Preferences propagate across two fixture tabs | Not tested on ChatGPT |
| Project rows in Recents | Route evidence fixtures | 22 Project-context rows were temporarily hidden by the production content bundle and restored during cleanup |
| Ordinary `/c/` rows in Recents | Unknown fixture rows remain visible | 8 observed `/c/` rows were `UNKNOWN` and remained visible; standalone status is unverified |
| Search and Project navigation | Filter scopes to Recents fixture only | No search or Project conversation link was activated live |

## Acceptance assessment

- Reproducible live Project-membership evidence: **demonstrated for the observed `/g/g-p-…/c/…` route pattern**.
- Live Project-route rows hidden from Recents by production classifier/filter code: **demonstrated in a reversible live DOM smoke run with mocked Chrome APIs**.
- Verified standalone classification: **not demonstrated**; ordinary `/c/` rows remain `UNKNOWN` and visible.
- Real extension installation on the authenticated profile: **user reported loading the unpacked extension in Chrome**. A user-supplied Elements screenshot shows outer listitem rows with generated one-pixel separators. The separator-gap correction passed browser regression tests; post-reload live confirmation remains pending.
- Project navigation, search, Work, live dynamic changes, and cloud synchronization: **not demonstrated**.
- Server-side conversation mutation: none was performed; source inspection shows no server mutation path.

The result is **PARTIALLY FEASIBLE**: live automatic Project-route filtering worked for the observed page state, but standalone proof, full extension integration, and broader native behavior are still unverified.
