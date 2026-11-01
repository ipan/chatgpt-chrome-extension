# Limitations and verification record

## Live-service compatibility

The ChatGPT web client is remote and its sidebar DOM is not a stable app API. The current classifier considers `/g/g-p-…/c/<conversation>` links or `/c/<conversation>` links inside explicit Project sections positive Project evidence. It does not infer that other `/g/<id>/c/<conversation>` routes are Projects; those remain unknown unless separate Project-section DOM evidence exists. Standalone requires explicit DOM markers (`data-project-membership="standalone"` or `data-is-project-conversation="false"`). Unknown or conflicting membership remains visible.

The native application workspace did not contain the browser-extension PoC. A separate `chatgpt-project-recents` repository does: its `src/content/adapters/chatgpt.ts` recognizes a unique expanded Recents button, a unique sibling-group root, and one-anchor `[role="group"]` rows; its `tests/unit/chatgpt-adapter.test.ts` encodes that structure. The native WebKit classifier ports those rules and fails open when rows/links are inside search/dialog or Project containers. `asdf exec npm test -- tests/unit/chatgpt-adapter.test.ts --run` passed all 6 original adapter tests; native synthetic WKWebView tests cover the same markup and protected-container exclusion. This parity does not establish compatibility with the live ChatGPT page.

## Authentication and identity providers

The WebView keeps OpenAI and Microsoft sign-in redirects inside its persistent browser session using the exact host allowlist documented in `SECURITY.md`. Additional enterprise federation hosts may still be blocked; the error identifies only the blocked hostname. This fixes missing navigation permissions, not identity-provider restrictions on embedded browsers. Authenticated sign-in, MFA, enterprise SSO, and persistence after app restart have not been validated against an authorized live account. No browser impersonation, cookie transfer, or identity-provider restriction bypass is supported.

## Other live acceptance criteria

Fixture tests cannot establish live sidebar selectors, search behavior, Project/Work availability, server synchronization, or behavior after ChatGPT changes its page implementation. These must be checked with an authorized account: standalone/Project/unknown Recents visibility, search, Project navigation, Work where enabled, conversation creation and moves, cross-client synchronization, and restart persistence.

The app does not implement a ChatGPT conversation database, private API synchronization, or fallback service. Site functionality unavailable in a WKWebView or the account is not recreated natively.

## Environment and status

Observed verification:

- Xcode 27.2 with the macOS 27.2 SDK built the macOS arm64 application successfully.
- XCTest passed 41/41 tests on macOS 26.7.1: 21 synthetic WebKit filtering tests, 11 policy/settings tests, and 9 native WebView tests. Coverage includes OpenAI/Microsoft redirect permissions, rejection of lookalike hosts, unchanged injection/bridge trust, blocked-redirect hostname privacy, and recovery on the next navigation.
- The existing PoC adapter suite passed 6/6 tests with `asdf exec npm test -- tests/unit/chatgpt-adapter.test.ts --run`.
- OpenAI's documented `*.auth.openai.com` namespace and the exact Microsoft hosts `login.microsoftonline.com`, `device.login.microsoftonline.com`, and `login.live.com` are allowed for embedded HTTPS navigation. The last device host was identified from the running app's hostname-only error after the user reported completing SSO provider steps. Its rejection is covered by a failing-before/passing-after regression. Permissions do not bypass device compliance, client certificates, or conditional access.
- The signed-out ChatGPT homepage and “Log in or sign up” dialog were visually observed in the native WebView before the device-host correction. The user subsequently reported successful SSO provider interaction, followed by an app error; accessibility inspection identified the blocked device-authentication host without reading account data or OAuth parameters.
- Full SSO completion through the device checkpoint back into an authenticated ChatGPT session, MFA, and restart session persistence remain unverified. No credentials, cookies, tokens, or conversation contents were inspected.
- No authenticated live Project/search/Work behavior or cross-client/cloud synchronization was tested. Fixture coverage is not live compatibility evidence.
- The implementation filters locally through reversible DOM presentation changes and does not issue conversation-mutation requests. This is an implementation boundary, not a live-service synchronization test.

Acceptance status: rebuilt signed-out page and sign-in dialog rendering passed; authentication policy regressions, original adapter fixture parity, synthetic filtering, and settings toggling passed. Completed authenticated login/session persistence, live Project filtering/navigation, search, Work, and cloud synchronization remain unverified. Xcode emitted a CoreSimulator framework version warning, but the macOS build and tests completed successfully. Distribution signing and notarization are not configured.
