import Combine
import Foundation
import SwiftUI
import WebKit

@MainActor
private final class WeakWebViewManagerTarget {
    weak var manager: WebViewManager?
}

@MainActor
final class WebViewManager: NSObject, ObservableObject {
    let settings: FilterSettings
    let webView: WKWebView

    @Published private(set) var isLoading = false
    @Published private(set) var estimatedProgress = 0.0
    @Published private(set) var canGoBack = false
    @Published private(set) var canGoForward = false
    @Published private(set) var errorMessage: String?

    private var observations: [NSKeyValueObservation] = []
    private var settingsObservation: AnyCancellable?
    private var handler: ScriptMessageHandler?
    private let errorTarget: WeakWebViewManagerTarget
    // WebKit emits this legacy error when a navigation policy intentionally cancels a frame.
    private static let policyInterruptionDomain = "WebKitErrorDomain"
    private static let policyInterruptionCode = 102

    private var navigationDelegate: NavigationDelegate?


    init(settings: FilterSettings, initialURL: URL? = URL(string: "https://chatgpt.com")) {
        let errorTarget = WeakWebViewManagerTarget()
        self.errorTarget = errorTarget
        self.settings = settings
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        let contentController = WKUserContentController()
        let handler = ScriptMessageHandler { [errorTarget] message in
            errorTarget.manager?.receive(message)
        }
        self.handler = handler
        contentController.add(handler, contentWorld: ScriptInjector.world, name: "filterBridge")
        for script in ScriptInjector.load() {
            contentController.addUserScript(script)
        }
        configuration.userContentController = contentController
        webView = WKWebView(frame: .zero, configuration: configuration)
        super.init()

        errorTarget.manager = self
        let navigationDelegate = NavigationDelegate(onNavigationStart: { [errorTarget] in
            errorTarget.manager?.errorMessage = nil
        }, onNavigationError: { [errorTarget] error in
            errorTarget.manager?.didFail(error)
        })
        self.navigationDelegate = navigationDelegate
        webView.navigationDelegate = navigationDelegate
        webView.allowsBackForwardNavigationGestures = true
        observeWebView()
        settingsObservation = settings.objectWillChange.sink { [weak self] _ in
            DispatchQueue.main.async { self?.applySettings() }
        }
        if let initialURL {
            webView.load(URLRequest(url: initialURL))
        }
    }

    private func observeWebView() {
        observations = [
            webView.observe(\.isLoading, options: [.initial, .new]) { [weak self] view, _ in
                Task { @MainActor in self?.isLoading = view.isLoading }
            },
            webView.observe(\.estimatedProgress, options: [.initial, .new]) { [weak self] view, _ in
                Task { @MainActor in self?.estimatedProgress = view.estimatedProgress }
            },
            webView.observe(\.canGoBack, options: [.initial, .new]) { [weak self] view, _ in
                Task { @MainActor in self?.canGoBack = view.canGoBack }
            },
            webView.observe(\.canGoForward, options: [.initial, .new]) { [weak self] view, _ in
                Task { @MainActor in self?.canGoForward = view.canGoForward }
            }
        ]
    }

    func goBack() { if webView.canGoBack { webView.goBack() } }
    func goForward() { if webView.canGoForward { webView.goForward() } }

    func reload() {
        errorMessage = nil
        if webView.url == nil {
            webView.load(URLRequest(url: URL(string: "https://chatgpt.com")!))
        } else {
            webView.reload()
        }
    }

    func zoomIn() { webView.pageZoom = min(3, webView.pageZoom + 0.1) }
    func zoomOut() { webView.pageZoom = max(0.5, webView.pageZoom - 0.1) }
    func resetZoom() { webView.pageZoom = 1 }

    func applySettings() {
        let enabled = settings.enabled
        let diagnostics = settings.diagnostics
        let script = "globalThis.ChatGPTMacFilter?.configure({enabled:\(enabled),diagnostics:\(diagnostics)});"
        webView.callAsyncJavaScript(script, arguments: [:], in: nil, in: ScriptInjector.world) { _ in }
    }

    func resetMembership() {
        webView.callAsyncJavaScript("globalThis.ChatGPTMacFilter?.reset();", arguments: [:], in: nil, in: ScriptInjector.world) { _ in }
    }

    private func receive(_ message: FilterMessage) {
        switch message {
        case .ready:
            applySettings()
        case .statistics(let statistics):
            settings.statistics = statistics
        }
    }

    func didFail(_ error: Error) {
        let nsError = error as NSError
        let isPolicyInterruption = nsError.domain == Self.policyInterruptionDomain
            && nsError.code == Self.policyInterruptionCode
        guard (error as? URLError)?.code != .cancelled, !isPolicyInterruption else { return }
        errorMessage = error.localizedDescription
    }
}
