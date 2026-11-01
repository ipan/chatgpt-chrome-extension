import SwiftUI
import WebKit

struct ChatGPTWebView: NSViewRepresentable {
    @ObservedObject var manager: WebViewManager

    func makeNSView(context: Context) -> WKWebView { manager.webView }

    func updateNSView(_ view: WKWebView, context: Context) { }
}
