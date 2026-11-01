import Foundation

enum NavigationDestination: Equatable {
    case embedded
    case external
    case blocked
}

enum NavigationPolicy {
    private static let embeddedHosts: Set<String> = [
        "chatgpt.com",
        "openai.com",
        "www.openai.com",
        "auth0.openai.com",
        "auth.openai.com",
        "accounts.google.com",
        "login.microsoftonline.com",
        "device.login.microsoftonline.com",
        "login.live.com",
        "appleid.apple.com"
    ]

    static func destination(for url: URL) -> NavigationDestination {
        guard isSafeHTTPS(url), let host = url.host?.lowercased() else { return .blocked }
        // OpenAI documents *.auth.openai.com for authentication. Match the DNS-label
        // boundary, never a substring or the broader *.openai.com namespace.
        let isOpenAIAuthentication = host.hasSuffix(".auth.openai.com")
        return embeddedHosts.contains(host) || isOpenAIAuthentication ? .embedded : .external
    }

    static func isChatGPT(_ url: URL) -> Bool {
        isSafeHTTPS(url) && url.host?.lowercased() == "chatgpt.com"
    }

    private static func isSafeHTTPS(_ url: URL) -> Bool {
        url.scheme?.lowercased() == "https"
            && url.user == nil
            && url.password == nil
            && (url.port == nil || url.port == 443)
            && url.host?.isEmpty == false
    }
}
