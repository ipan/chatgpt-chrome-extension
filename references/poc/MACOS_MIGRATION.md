# macOS migration assessment

## Recommendation

The live page exposed a Recents region containing Project-context routes, and the production content bundle hid those rows in a reversible smoke run. The assessment is **PARTIALLY FEASIBLE**, not complete: the extension was not installed in the authenticated profile, ordinary `/c/…` rows remain `UNKNOWN`, and live search, Project navigation, cloud synchronization, and broader dynamic behavior remain unverified. Close those gaps before committing to native-client development.

For the smallest migration that preserves the official ChatGPT application, evaluate a **Safari Web Extension** first. A native SwiftUI/WKWebView shell is a separate browser product with additional authentication, session isolation, and maintenance risk; it does not inherit Safari's signed-in session by default.

## Option comparison

| Target | Reuse potential | Authentication / SSO | Main risks |
|---|---|---|---|
| Safari Web Extension | Highest. Content classifier, reversible marker/CSS, status model, and most DOM adapter code can be shared. Replace Chrome APIs where necessary and package with a Safari app extension target. | Runs in Safari's existing profile and uses Safari's existing site session. Enterprise policies may still restrict extension installation or host access. | Safari Web Extension API/version differences; packaging and signing; ChatGPT DOM changes; permissions and content-script lifecycle differ from Chromium. |
| SwiftUI + WKWebView | Low-to-medium. Can reuse the TypeScript classifier and filter bundle only after verified selectors exist; a native host and script bridge are required. | WKWebView has its own website data store and cookies; Safari login is not automatically shared. OAuth or enterprise SSO providers may block embedded web views or require system-browser authentication. Do not automate credentials or copy cookies/tokens. | Separate session, IdP/SSO compatibility, web-view policy/terms constraints, injected-script lifecycle, bridge security, macOS/WebKit behavior divergence, review and maintenance burden. |
| Native shell with embedded browser | Depends on engine. Tauri on macOS uses WebKit/WKWebView; Electron carries Chromium but substantially increases app size and update surface. | Typically a distinct embedded-browser profile; Safari/Chrome account state is not automatically shared. Enterprise SSO behavior must be tested with actual IdPs and policy settings. | Larger maintenance/security surface, browser compatibility drift, update/signing pipeline, inaccessible extension APIs, duplicate auth support, and potential app-container restrictions. |

## Suggested path

1. **Resolve feasibility first.** On an explicitly authenticated test account, observe only supported rendered UI and ordinary Project navigation. Record reproducible affirmative membership evidence. If membership is not available, stop native migration work on automatic filtering rather than substituting manual annotations or private APIs.
2. **Prototype Safari Web Extension.** Port the content-side adapter and popup/status flow. Keep the existing rule: only `PROJECT` hides; `STANDALONE` needs affirmative evidence; `UNKNOWN` remains visible. Do not import Chrome-specific APIs without a small compatibility layer or direct Safari implementation.
3. **Validate Safari independently.** Test a clean Safari profile and an already-authenticated Safari profile; verify the supported macOS versions, extension permission prompts, SPA route transitions, Project expand/collapse, search, and multiple tabs. Test enterprise SSO with the actual supported identity providers; do not infer from consumer login.
4. **Only then compare native shell options.** If a custom SwiftUI shell is still needed, test WKWebView sign-in and SSO before building the UI. Use a dedicated website data store and make isolation explicit. Never transfer browser credentials or claim to share an existing browser login without an approved, supported mechanism.
5. **Preserve app boundaries.** Keep filtering presentational, with no server-side conversation changes. Keep native/extension diagnostics free of conversation titles and message content.

## SwiftUI / WKWebView integration boundaries

A SwiftUI container can host `WKWebView`, register a `WKUserScript` at document start/end, and use a narrowly scoped `WKScriptMessageHandler` for native settings/status. This is not equivalent to Chrome Manifest V3 content-script injection. The host app must explicitly control allowed origins, frame handling, message validation, navigation policies, script cleanup, and state restoration. Avoid a general-purpose JavaScript-to-native bridge; do not expose arbitrary native actions from page messages.

WKWebView uses WebKit and its own website data-store configuration. Choose persistent versus nonpersistent storage deliberately; either choice changes sign-in behavior. Do not assume Safari's cookies, enterprise certificates, passkeys, or single-sign-on state will appear in the embedded view. Test current Google/Apple/enterprise identity-provider policies and any managed-device restrictions before committing to WKWebView. Unsupported embedded user-agent flows may require Safari/system-browser authentication, which can produce a separate session rather than transparently signing in the WKWebView.

## Safari Web Extension porting

Safari Web Extensions provide a closer fit to the requirement of preserving the official ChatGPT application in its native Safari session. Package the extension with a containing macOS app, validate Safari-specific manifest support and API availability for the minimum supported OS, and adapt popup/background messaging where Chrome APIs differ. Validate permissions, content-script injection timing, storage semantics, and storage sync behavior rather than assuming Chrome's `chrome.storage.local` semantics carry over. Keep extension settings distinct from ChatGPT cloud data.

## Maintenance and release risks

- ChatGPT is a third-party web app; sidebar markup and route behavior can change without notice. Maintain a fail-open unsupported-state detector and live regression checklist.
- Chromium Playwright fixture tests establish only extension mechanics. They do not substitute for Safari/WebKit testing or live ChatGPT checks.
- A browser shell increases responsibility for authentication, update policy, accessibility, content security, crash handling, and privacy disclosures.
- Enterprise SSO, managed browser policies, VPN/certificate behavior, and minimum macOS/WebKit versions remain untested in this PoC.
- Do not claim native feasibility until at least one live membership signal is documented and the chosen browser target passes read-only navigation and reversible-filter checks.
