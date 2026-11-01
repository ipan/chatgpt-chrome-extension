import WebKit

@MainActor
enum ScriptInjector {
    static let world = WKContentWorld.world(name: "ChatGPTMac.Filter")
    private static let filenames = ["ConversationClassifier", "SidebarFilter", "SidebarObserver"]

    static func load() -> [WKUserScript] {
        filenames.compactMap { filename in
            guard let url = Bundle.main.url(forResource: filename, withExtension: "js", subdirectory: "Filtering")
                    ?? Bundle.main.url(forResource: filename, withExtension: "js"),
                  let source = try? String(contentsOf: url, encoding: .utf8) else {
                return nil
            }
            return WKUserScript(source: source, injectionTime: .atDocumentStart,
                                forMainFrameOnly: true, in: world)
        }
    }
}
