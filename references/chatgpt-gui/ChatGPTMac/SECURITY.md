# Security

## Trust boundaries

The official ChatGPT and approved sign-in pages are remote, untrusted web content. `WKWebView` retains the platform's web security protections; the app does not impersonate another browser, intercept private requests, use undocumented endpoints, or manipulate account state.

- Embedded navigation is restricted to approved HTTPS hosts and OpenAI's documented `auth.openai.com` authentication namespace. The filter injection is narrower: exact `https://chatgpt.com` host, no credentials, and default HTTPS port only.
- Filtering runs in an isolated named `WKContentWorld`, main frame only. No app filesystem or arbitrary native command interface is exposed to page JavaScript.
- The message handler accepts only the explicitly defined `ready` and aggregate `statistics` payloads from the main frame with the exact ChatGPT security origin. It validates schema, types, integer bounds, and counts; unknown fields and message types are rejected.
- No browser cookies, passwords, session tokens, conversation text, or conversation identifiers are read, exported, persisted by this app, or logged. The app does not implement native credential storage.
- Diagnostics are disabled by default and contain no conversation content. Settings and aggregate UI statistics are local.
- Filtering changes reversible page presentation only. It does not delete page nodes, modify React state, archive, move, or delete conversations, or issue server mutations.

## Authentication

Authentication is performed by the website inside WebKit and is not bypassed by this client. Enterprise identity providers may use additional redirect hosts or browser restrictions beyond the explicit allowlist. Do not widen the allowlist without evaluating the security and sign-in flow; do not work around an organization's restrictions. MFA, enterprise SSO, and authentication persistence must be validated using an authorized live account before relying on this application. See `LIMITATIONS.md`.

Approved embedded HTTPS hosts (default/443 port, no URL credentials): `chatgpt.com`, `openai.com`, `www.openai.com`, `auth.openai.com`, `auth0.openai.com`, `login.microsoftonline.com`, `device.login.microsoftonline.com`, `login.live.com`, `accounts.google.com`, and `appleid.apple.com`. Microsoft's exact device-authentication host was observed in the user's SSO flow; this permission does not bypass managed-device checks, client-certificate requirements, or conditional access. DNS-label-boundary subdomains of `auth.openai.com` are approved, including `external.auth.openai.com` and `setup.auth.openai.com`, matching [OpenAI's documented authentication namespace](https://help.openai.com/en/articles/9247338-network-recommendations-for-chatgpt-errors-on-web-and-apps). Other OpenAI/Microsoft subdomains are not automatically approved. Authentication navigation grants no script-injection or native-bridge privileges: those remain limited to exact `https://chatgpt.com`.

Unapproved automatic main-frame redirects remain blocked and produce a visible error containing only the hostname, not the path, OAuth query, fragment, or credentials. External clicked links still open in the default browser. A new allowed navigation clears previous load errors. Additional enterprise federation hosts require individual review; arbitrary Microsoft/OpenAI subdomains outside the explicit `auth.openai.com` namespace and corporate identity providers are not automatically approved.

## WebKit storage

The persistent default `WKWebsiteDataStore` allows WebKit to retain website data across app launches as supported by ChatGPT and the identity provider. The app does not manually access or copy this data. Use the normal ChatGPT sign-out controls and macOS account/device security practices.
