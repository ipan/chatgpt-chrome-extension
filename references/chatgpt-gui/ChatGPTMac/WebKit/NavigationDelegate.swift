import AppKit
import WebKit


@MainActor
final class NavigationDelegate: NSObject, WKNavigationDelegate {


    private let onNavigationStart: () -> Void
    private let onNavigationError: (Error) -> Void

    init(onNavigationStart: @escaping () -> Void, onNavigationError: @escaping (Error) -> Void) {
        self.onNavigationStart = onNavigationStart
        self.onNavigationError = onNavigationError
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        let destination = NavigationPolicy.destination(for: url)


        switch destination {
        case .embedded:
            if navigationAction.targetFrame == nil {
                webView.load(navigationAction.request)
                decisionHandler(.cancel)
            } else {
                decisionHandler(.allow)
            }
        case .external:
            if navigationAction.navigationType == .linkActivated {
                NSWorkspace.shared.open(url)
            } else if navigationAction.targetFrame?.isMainFrame != false {
                reportBlockedNavigation(url)
            }
            decisionHandler(.cancel)
        case .blocked:
            if navigationAction.targetFrame?.isMainFrame != false {
                reportBlockedNavigation(url)
            }
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse,
                 decisionHandler: @escaping @MainActor @Sendable (WKNavigationResponsePolicy) -> Void) {
        if let url = navigationResponse.response.url,
           NavigationPolicy.destination(for: url) == .embedded {
            decisionHandler(.allow)
        } else {
            if navigationResponse.isForMainFrame, let url = navigationResponse.response.url {
                reportBlockedNavigation(url)
            }
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        onNavigationStart()
    }


    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        onNavigationError(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        onNavigationError(error)
    }

    private func reportBlockedNavigation(_ url: URL) {
        // Never include OAuth query parameters, credentials, paths, or fragments in UI errors.
        let host = url.host ?? "an unsupported destination"
        onNavigationError(NSError(domain: "ChatGPTMac.Navigation", code: 1, userInfo: [
            NSLocalizedDescriptionKey: "Navigation to \(host) was blocked by this app's security policy. This sign-in provider is not approved for embedded navigation."
        ]))
    }
}
