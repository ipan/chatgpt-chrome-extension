# ChatGPTMac

A native SwiftUI macOS shell embedding the official ChatGPT website in a persistent `WKWebView`. The app adds a local, reversible filter that hides conversations only when the page provides positive Project-membership evidence in general Recents. It does not replace ChatGPT, keep a conversation database, or change server-side conversation state.

## Requirements

- macOS 14 or later.
- Xcode with a macOS SDK. The project was generated and is intended to build with Xcode's native project support.
- No runtime third-party dependencies.

## Build, test, run

Run from the `references/chatgpt-gui/` directory in this repository:

```sh
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
xcodebuild -project ChatGPTMac/ChatGPTMac.xcodeproj \
  -scheme ChatGPTMac -configuration Debug \
  -derivedDataPath /tmp/chatgpt-gui-derived CODE_SIGNING_ALLOWED=NO build

xcodebuild -project ChatGPTMac/ChatGPTMac.xcodeproj \
  -scheme ChatGPTMac -configuration Debug \
  -derivedDataPath /tmp/chatgpt-gui-derived CODE_SIGNING_ALLOWED=NO test

open /tmp/chatgpt-gui-derived/Build/Products/Debug/ChatGPTMac.app
```
If Xcode is installed elsewhere, set `DEVELOPER_DIR` to that Xcode's `Contents/Developer` directory. Signing configuration and distribution notarization are not included.

## Behavior

- ChatGPT loads from `https://chatgpt.com` using `WKWebsiteDataStore.default()`; WebKit manages site data and authentication. The application does not read or export cookies, credentials, tokens, conversation contents, or private API traffic.
- Main-frame document-start filtering scripts run in the named isolated `WKContentWorld`. The native bridge only accepts a small, validated message schema from the main frame at the exact ChatGPT origin.
- The verified Recents adapter requires one expanded `Recents` button, an unambiguous sibling root, valid same-origin conversation routes, and one conversation anchor per `[role="group"]` row; it hides only `/g/g-p-…/c/<conversation>` Project routes. `/c/<conversation>` and other `/g/<id>/c/<conversation>` routes remain unknown unless explicit Project-section evidence proves membership. Rows/links inside search dialogs or Project containers are excluded. Ambiguous, collapsed, or malformed verified Recents structures fail open. If no Recents button exists, conservative DOM adapters remain available.
- Filtering and diagnostic toggles are stored locally in `UserDefaults`; diagnostics default off. Statistics are aggregate counts only.
- Commands: Cmd+R reload, Cmd+[ / Cmd+] back/forward, Cmd+, Settings, Cmd+0 reset zoom, Cmd++ / Cmd+- zoom. Closing the main window does not intentionally replace the app-owned WebView.
- OpenAI sign-in hosts (`openai.com`, `www.openai.com`, `auth.openai.com`, `auth0.openai.com`, and subdomains of `auth.openai.com`, including `external.auth.openai.com`) and Microsoft sign-in hosts (`login.microsoftonline.com`, `device.login.microsoftonline.com`, `login.live.com`) stay in the persistent WebView. Other OpenAI and Microsoft subdomains are not automatically approved. Filtering and bridge trust remain exact `chatgpt.com` only. Microsoft device-compliance and conditional-access checks remain enforced. See `SECURITY.md` for the navigation policy.
- Other HTTPS link activations open in the default browser. Unapproved automatic main-frame redirects show a hostname-only security-policy error rather than silently stopping. New navigations clear stale load errors. WebKit's cancellation notification does not overwrite a specific blocked-host error; genuine network failures still show the retry surface.

## Verification status

Synthetic fixture tests exercise classification, reversible DOM filtering, the native message contract, navigation policy, settings, and WebView configuration. Fixtures do not establish compatibility with ChatGPT's live, changing interface. Authenticated live ChatGPT use, enterprise SSO, MFA, restart sign-in persistence, Work support, and cross-client cloud synchronization require separate authorized live-session verification; see `LIMITATIONS.md`.
