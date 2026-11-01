# Project: Native ChatGPT macOS Client — SwiftUI + WKWebView

## Role

Act as a senior macOS engineer specializing in SwiftUI, AppKit, WebKit, JavaScript interoperability, and secure desktop application architecture.

Build a functional native macOS ChatGPT client using SwiftUI and WKWebView.

The primary objective is to customize ChatGPT's conversation organization while preserving the official ChatGPT experience, including Chat, Projects, Work, account authentication, and cloud synchronization.

Do not build a replacement ChatGPT backend.

## 1. Primary Requirement

**Exclude conversations belonging to ChatGPT Projects from the general Recents sidebar.**

Expected behavior:

- Standalone conversations remain visible in Recents.
- Project-associated conversations are hidden from Recents.
- Project conversations remain accessible inside their Projects.
- Conversations with unknown project membership remain visible.
- ChatGPT search continues to work.
- All changes are local UI modifications.
- No conversation is deleted, archived, moved, or modified server-side.

The official ChatGPT website remains the source of truth for conversations and project membership.

## 2. Technology Requirements

- Swift 6
- SwiftUI
- AppKit where necessary
- WKWebView / WebKit
- WKUserScript for JavaScript injection
- WKContentWorld for script isolation where appropriate
- WKScriptMessageHandler for controlled communication
- Swift concurrency
- macOS Keychain when native credential storage is necessary
- XCTest / Swift Testing
- Xcode project

Target the latest stable macOS SDK available in the development environment.

Prefer native Apple frameworks over third-party dependencies.

Do not introduce Electron, Tauri, or an external backend.

## 3. Repository Structure

Use the following structure as a starting point:

```text
ChatGPTMac/
├── ChatGPTMac.xcodeproj
├── App/
│   ├── ChatGPTMacApp.swift
│   └── AppState.swift
├── Views/
│   ├── MainWindow.swift
│   ├── ChatGPTWebView.swift
│   └── SettingsView.swift
├── WebKit/
│   ├── WebViewManager.swift
│   ├── NavigationDelegate.swift
│   ├── ScriptMessageHandler.swift
│   └── ScriptInjector.swift
├── Filtering/
│   ├── SidebarFilter.js
│   ├── ConversationClassifier.js
│   └── SidebarObserver.js
├── Models/
│   └── FilterSettings.swift
├── Resources/
│   └── Scripts/
├── Tests/
│   ├── WebViewTests.swift
│   ├── FilteringTests.swift
│   └── Fixtures/
└── README.md
```

Adjust the structure when justified by the implementation.

## 4. Phase 1 — Functional macOS Shell

Implement a native SwiftUI application with:

1. A main application window.
2. An embedded WKWebView loading `https://chatgpt.com`.
3. Standard macOS window resizing.
4. Back, forward, and reload navigation.
5. Native keyboard shortcuts.
6. Loading progress and error states.
7. External-link handling.
8. Persistent website data storage.
9. Standard macOS application menus.
10. A native Settings window.

Use a persistent `WKWebsiteDataStore` to allow supported ChatGPT authentication sessions to survive application restarts.

Do not extract, export, log, or manually manipulate authentication cookies or tokens.

Verify whether ChatGPT authentication works in WKWebView, including enterprise SSO and MFA.

If authentication is blocked or unsupported, report the limitation. Do not bypass identity-provider restrictions or impersonate another browser.

## 5. Phase 2 — JavaScript Filtering Integration

Migrate the existing browser-extension PoC into WKWebView.

First inspect the existing repository and identify:

- Manifest V3 entry points.
- Content scripts.
- Conversation membership classifier.
- DOM observers.
- CSS filtering logic.
- Extension storage dependencies.
- Browser extension messaging dependencies.

Preserve the existing tested classification and filtering behavior.

### Script injection

Use `WKUserContentController` and `WKUserScript` to inject the filtering code.

Prefer document-start injection where appropriate, but ensure DOM-dependent initialization waits until the necessary elements exist.

Evaluate whether the scripts should run in an isolated `WKContentWorld`.

Use the page content world only if required and document why.

Do not rely on undocumented ChatGPT backend endpoints.

### Filtering rules

Implement the following classification model:

```typescript
type Membership =
  | "PROJECT"
  | "STANDALONE"
  | "UNKNOWN";
```

Filtering behavior:

- `PROJECT`: Hide from general Recents.
- `STANDALONE`: Show.
- `UNKNOWN`: Show.

Use reversible CSS-based filtering.

Do not delete DOM elements.

Do not modify React application state.

Do not interfere with navigation or conversation selection.

### Dynamic updates

Support:

- Sidebar expansion and collapse.
- Project expansion and collapse.
- Conversation creation.
- Conversation renaming.
- Moving conversations between Projects and Recents.
- ChatGPT client-side navigation.
- Page reloads.
- Switching between Chat and Work.

Use MutationObserver with debouncing and appropriate cleanup.

Avoid excessive DOM rescanning.

## 6. Phase 3 — Native Settings

Create a SwiftUI Settings interface.

Required settings:

- Enable/disable project-aware Recents filtering.
- Enable diagnostic logging.
- Display filtering statistics.
- Reset locally cached membership metadata.
- Reload ChatGPT.

Persist settings using UserDefaults or AppStorage.

Provide a controlled Swift-to-JavaScript communication bridge so changing settings immediately updates the embedded page.

The bridge must:

- Accept only explicitly defined message types.
- Validate message payloads.
- Avoid exposing arbitrary native command execution.
- Avoid passing credentials or session tokens.
- Avoid exposing filesystem access to untrusted page scripts.

## 7. Phase 4 — Cloud Synchronization

Preserve the official ChatGPT website as the cloud-backed conversation interface.

Do not implement a separate conversation database.

Do not duplicate conversation history locally.

Do not attempt to synchronize ChatGPT Projects using private APIs.

Verify that:

1. Conversations created in the macOS client appear in the official ChatGPT web application.
2. Conversations created in the official web application appear in the macOS client.
3. Project membership changes are reflected after normal synchronization.
4. Filtering never changes server-side conversation state.
5. ChatGPT Work remains accessible where supported.

Cloud synchronization is handled by ChatGPT, not by the native application.

If the embedded website does not support a feature, document the limitation instead of implementing an unsupported workaround.

## 8. Phase 5 — Native macOS Integration

Implement:

- Cmd+R: Reload.
- Cmd+[: Back.
- Cmd+]: Forward.
- Cmd+,: Settings.
- Cmd+0: Reset zoom.
- Cmd++: Zoom in.
- Cmd+-: Zoom out.

Use native macOS menus.

Support light and dark appearance.

Preserve application state when the main window is closed and reopened.

Avoid unnecessarily recreating WKWebView instances, which could interrupt active conversations or Work sessions.

## 9. Phase 6 — Testing

Implement automated tests for:

- Conversation classification.
- Recents filtering.
- Unknown membership behavior.
- Dynamic DOM updates.
- Enabling and disabling filtering.
- Script initialization.
- Script-message validation.
- Settings persistence.
- WebView navigation behavior.

Reuse existing browser PoC fixtures where possible.

For integration tests, distinguish between synthetic HTML fixtures and the live ChatGPT website.

Do not claim that fixture tests establish compatibility with the live website.

Perform live tests only when an authenticated browser session is available.

## 10. Security Requirements

- Use HTTPS.
- Restrict navigation and script injection to explicitly approved origins.
- Do not disable WebKit security protections.
- Do not bypass authentication or enterprise security controls.
- Do not store ChatGPT credentials.
- Do not log conversation contents.
- Do not intercept private API traffic.
- Do not use undocumented endpoints.
- Do not expose unrestricted native APIs to JavaScript.
- Keep diagnostic logging disabled by default.

Pay particular attention to WKScriptMessageHandler security boundaries and untrusted webpage content.

## 11. Required Deliverables

Produce:

1. A compilable Xcode project.
2. A working SwiftUI macOS application.
3. A persistent WKWebView integration.
4. JavaScript injection infrastructure.
5. The migrated Recents filtering logic.
6. Native settings and keyboard shortcuts.
7. Automated tests.
8. README with build and execution instructions.
9. SECURITY.md documenting authentication and WebKit risks.
10. LIMITATIONS.md documenting unsupported ChatGPT features and compatibility constraints.

## 12. Acceptance Criteria

The MVP is complete when:

- The application builds and launches successfully.
- ChatGPT loads inside WKWebView.
- Supported authentication works and persists across restarts.
- Standalone conversations remain visible in Recents.
- Verified Project conversations are hidden from Recents.
- Unknown conversations remain visible.
- Project navigation remains functional.
- Search remains functional.
- ChatGPT cloud synchronization continues working.
- Filtering can be toggled without restarting the application.
- No server-side conversation state is modified.
- The app does not require private ChatGPT APIs.

If authentication or other critical functionality is blocked by the embedded browser environment, explicitly mark the affected acceptance criteria as failed.

## 13. Execution Instructions

Do not stop after producing an architecture proposal.

1. Inspect the repository and existing browser PoC.
2. Establish the Xcode project.
3. Implement the minimal WKWebView shell.
4. Build and launch the application.
5. Validate ChatGPT authentication compatibility.
6. Integrate the existing JavaScript filtering code.
7. Implement native settings.
8. Run automated tests.
9. Fix compilation errors and test failures.
10. Produce a final implementation and verification report.

Prioritize a small, working implementation over unnecessary abstractions.

Do not invent successful test results.

If the development environment lacks Xcode or macOS, generate the source project and document which build and runtime checks could not be performed.

## 14. Future Architecture

Keep the implementation extensible for:

- Multiple ChatGPT windows.
- Native tab management.
- Menu bar quick access.
- Native notifications.
- Global keyboard shortcuts.
- Local MCP integrations.
- Custom ChatGPT workspace layouts.
- ChatGPT Work task monitoring, where supported.
- Optional iCloud synchronization of application preferences.

These features are out of scope for the initial MVP.

**Primary engineering priority: Maintain the official ChatGPT cloud experience while adding a reliable, reversible, native macOS conversation-organization layer.**
