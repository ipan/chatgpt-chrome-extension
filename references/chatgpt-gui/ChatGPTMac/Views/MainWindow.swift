import SwiftUI

struct MainWindow: View {
    @ObservedObject var state: AppState
    @ObservedObject private var browser: WebViewManager
    @Environment(\.colorScheme) private var colorScheme

    init(state: AppState) {
        self.state = state
        _browser = ObservedObject(wrappedValue: state.browser)
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 8) {
                Button { browser.goBack() } label: { Image(systemName: "chevron.left") }
                    .disabled(!browser.canGoBack).help("Back")
                Button { browser.goForward() } label: { Image(systemName: "chevron.right") }
                    .disabled(!browser.canGoForward).help("Forward")
                Button { browser.reload() } label: { Image(systemName: "arrow.clockwise") }
                    .help("Reload ChatGPT")
                if browser.isLoading {
                    ProgressView(value: browser.estimatedProgress)
                        .frame(maxWidth: 140).controlSize(.small)
                }
                Spacer()
                if browser.settings.enabled {
                    Text("Project-aware Recents").font(.caption).foregroundStyle(.secondary)
                }
            }
            .padding(.horizontal, 12).padding(.vertical, 8)
            Divider()
            ZStack {
                ChatGPTWebView(manager: browser)
                if let error = browser.errorMessage, !browser.isLoading {
                    ContentUnavailableView {
                        Label("Unable to Load ChatGPT", systemImage: "wifi.exclamationmark")
                    } description: {
                        Text(error)
                    } actions: {
                        Button("Try Again", action: browser.reload)
                    }
                    .padding()
                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 12))
                }
            }
        }
        .preferredColorScheme(colorScheme)
        .background(WindowCommands(browser: browser).frame(width: 0, height: 0))
    }
}

private struct WindowCommands: NSViewRepresentable {
    let browser: WebViewManager

    func makeNSView(context: Context) -> NSView {
        let view = NSView(frame: .zero)
        DispatchQueue.main.async { view.window?.title = "ChatGPT" }
        return view
    }

    func updateNSView(_ nsView: NSView, context: Context) {
        DispatchQueue.main.async { nsView.window?.title = browser.isLoading ? "ChatGPT — Loading" : "ChatGPT" }
    }
}

struct ChatGPTCommands: Commands {
    let state: AppState

    var body: some Commands {
        CommandGroup(after: .toolbar) {
            Button("Reload ChatGPT") { state.browser.reload() }
                .keyboardShortcut("r", modifiers: .command)
            Button("Back") { state.browser.goBack() }
                .keyboardShortcut("[", modifiers: .command)
            Button("Forward") { state.browser.goForward() }
                .keyboardShortcut("]", modifiers: .command)
            Divider()
            Button("Zoom In") { state.browser.zoomIn() }
                .keyboardShortcut("+", modifiers: .command)
            Button("Zoom Out") { state.browser.zoomOut() }
                .keyboardShortcut("-", modifiers: .command)
            Button("Reset Zoom") { state.browser.resetZoom() }
                .keyboardShortcut("0", modifiers: .command)
        }
    }
}
