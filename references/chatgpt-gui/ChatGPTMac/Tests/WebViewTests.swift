import XCTest
import WebKit
@testable import ChatGPTMac

@MainActor
final class WebViewTests: XCTestCase {
    func testZoomIsBoundedAndResettable() {
        let manager = WebViewManager(settings: FilterSettings(), initialURL: nil)
        for _ in 0..<30 { manager.zoomIn() }
        XCTAssertEqual(manager.webView.pageZoom, 3, accuracy: 0.001)
        for _ in 0..<60 { manager.zoomOut() }
        XCTAssertEqual(manager.webView.pageZoom, 0.5, accuracy: 0.001)
        manager.resetZoom()
        XCTAssertEqual(manager.webView.pageZoom, 1)
    }

    func testRepresentableUpdatesRetainWebViewAndSessionState() {
        let state = AppState(initialURL: nil)
        let original = state.browser.webView
        original.pageZoom = 1.5
        state.browser.settings.enabled.toggle()
        XCTAssertTrue(original === state.browser.webView)
        XCTAssertEqual(state.browser.webView.pageZoom, 1.5)
        state.browser.settings.enabled.toggle()
    }

    func testDefaultDataStorePersistsAndScriptsRunOnlyInIsolatedMainFrameWorld() async throws {
        let manager = WebViewManager(settings: FilterSettings(), initialURL: nil)
        XCTAssertTrue(manager.webView.configuration.websiteDataStore.isPersistent)
        let scripts = manager.webView.configuration.userContentController.userScripts
        XCTAssertEqual(scripts.count, 3)
        XCTAssertTrue(scripts.allSatisfy(\.isForMainFrameOnly))
        manager.webView.loadHTMLString("<html><body></body></html>", baseURL: URL(string: "https://chatgpt.com"))
        try await eventually {
            try await evaluate(manager.webView, "typeof globalThis.ChatGPTMacFilter", in: ScriptInjector.world) == "object"
        }
        let page = try await evaluate(manager.webView, "typeof globalThis.ChatGPTMacFilter", in: .page)
        XCTAssertEqual(page, "undefined")
        XCTAssertNil(manager.errorMessage)
    }

    private func evaluate(_ webView: WKWebView, _ script: String, in world: WKContentWorld) async throws -> String {
        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<String, Error>) in
            webView.evaluateJavaScript(script, in: nil, in: world) { result in
                switch result {
                case .success(let value): continuation.resume(returning: value as? String ?? "undefined")
                case .failure(let error): continuation.resume(throwing: error)
                }
            }
        }
    }

    private func eventually(_ condition: () async throws -> Bool) async throws {
        let deadline = ContinuousClock.now.advanced(by: .seconds(4))
        while ContinuousClock.now < deadline {
            if (try? await condition()) == true { return }
            try await Task.sleep(for: .milliseconds(25))
        }
        XCTFail("The filtering API or expected state was not reached before timeout.")
    }

    func testLatestFilteringStatisticsAreAvailableToSettings() {
        let settings = FilterSettings()
        settings.statistics = FilterStatistics(project: 3, standalone: 4, unknown: 2, hidden: 2)
        XCTAssertEqual(settings.statistics, FilterStatistics(project: 3, standalone: 4, unknown: 2, hidden: 2))
    }

    func testCanceledExternalNavigationDoesNotReplacePageWithError() {
        let manager = WebViewManager(settings: FilterSettings(), initialURL: nil)
        manager.didFail(URLError(.cancelled))
        XCTAssertNil(manager.errorMessage)
    }

    func testWebKitPolicyInterruptionDoesNotShowLoadError() {
        let manager = WebViewManager(settings: FilterSettings(), initialURL: nil)
        manager.didFail(NSError(domain: "WebKitErrorDomain", code: 102,
                                userInfo: [NSLocalizedDescriptionKey: "Frame load interrupted"]))
        XCTAssertNil(manager.errorMessage)
    }

    func testNetworkFailureRemainsVisible() {
        let manager = WebViewManager(settings: FilterSettings(), initialURL: nil)
        let error = URLError(.notConnectedToInternet)
        manager.didFail(error)
        XCTAssertEqual(manager.errorMessage, error.localizedDescription)
    }

    func testUnapprovedNavigationCannotLeaveChatGPTOrigin() async throws {
        let manager = WebViewManager(settings: FilterSettings(), initialURL: nil)
        manager.webView.loadHTMLString("<html><body>fixture</body></html>", baseURL: URL(string: "https://chatgpt.com"))
        try await eventually {
            try await evaluate(manager.webView, "document.body.textContent", in: .page) == "fixture"
        }
        _ = try await evaluate(manager.webView, "location.href = 'https://example.com/?code=secret-test-code&state=secret-test-state'", in: .page)
        try await Task.sleep(for: .milliseconds(300))
        let body = try await evaluate(manager.webView, "document.body.textContent", in: .page)
        XCTAssertEqual(body, "fixture")
        XCTAssertTrue(manager.errorMessage?.contains("example.com") == true)
        XCTAssertFalse(manager.errorMessage?.contains("secret-test") == true)
        manager.webView.loadHTMLString("<html><body>recovered</body></html>", baseURL: URL(string: "https://chatgpt.com"))
        try await eventually {
            try await evaluate(manager.webView, "document.body.textContent", in: .page) == "recovered"
        }
        XCTAssertNil(manager.errorMessage)
    }

    func testSettingsImmediatelyToggleFilteringInPersistentWebView() async throws {
        let suite = "ChatGPTMac.WebViewBridgeTests.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        let settings = FilterSettings(defaults: defaults)
        let manager = WebViewManager(settings: settings, initialURL: nil)
        let html = """
        <html><body><nav aria-label="Sidebar">
          <section id="history"><ul><li id="project-row"><a href="/c/project-chat">Project chat</a></li></ul></section>
          <section data-testid="project-conversations"><a href="/c/project-chat">Project copy</a></section>
        </nav></body></html>
        """
        manager.webView.loadHTMLString(html, baseURL: URL(string: "https://chatgpt.com"))
        try await eventually {
            try await evaluate(manager.webView, "getComputedStyle(document.getElementById('project-row')).display", in: ScriptInjector.world) == "none"
        }

        settings.enabled = false
        try await eventually {
            try await evaluate(manager.webView, "getComputedStyle(document.getElementById('project-row')).display", in: ScriptInjector.world) != "none"
        }

        settings.enabled = true
        try await eventually {
            try await evaluate(manager.webView, "getComputedStyle(document.getElementById('project-row')).display", in: ScriptInjector.world) == "none"
        }
    }
}
