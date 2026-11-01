import CoreFoundation
import Foundation
import WebKit

struct FilterStatistics: Equatable {
    let project: Int
    let standalone: Int
    let unknown: Int
    let hidden: Int

    static let zero = FilterStatistics(project: 0, standalone: 0, unknown: 0, hidden: 0)
}

enum FilterMessage: Equatable {
    case ready
    case statistics(FilterStatistics)

    static func parse(_ body: Any) -> FilterMessage? {
        guard let payload = body as? [String: Any], let type = payload["type"] as? String else {
            return nil
        }
        switch type {
        case "ready":
            guard payload.count == 1 else { return nil }
            return .ready
        case "statistics":
            guard payload.count == 5,
                  let project = count(payload["project"]),
                  let standalone = count(payload["standalone"]),
                  let unknown = count(payload["unknown"]),
                  let hidden = count(payload["hidden"]),
                  hidden <= project,
                  project + standalone + unknown <= 1_000_000 else {
                return nil
            }
            return .statistics(FilterStatistics(project: project, standalone: standalone, unknown: unknown, hidden: hidden))
        default:
            return nil
        }
    }

    private static func count(_ value: Any?) -> Int? {
        guard let number = value as? NSNumber,
              CFGetTypeID(number) != CFBooleanGetTypeID() else { return nil }
        let value = number.doubleValue
        guard value.isFinite, value >= 0, value <= 1_000_000,
              value.rounded(.towardZero) == value else { return nil }
        return Int(value)
    }
}

@MainActor
final class ScriptMessageHandler: NSObject, WKScriptMessageHandler {
    private let onMessage: @MainActor (FilterMessage) -> Void

    init(onMessage: @escaping @MainActor (FilterMessage) -> Void) {
        self.onMessage = onMessage
        super.init()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        let origin = message.frameInfo.securityOrigin
        guard Self.isTrustedFrame(
            isMainFrame: message.frameInfo.isMainFrame,
            scheme: origin.protocol,
            host: origin.host,
            port: origin.port
        ), let parsed = FilterMessage.parse(message.body) else { return }
        onMessage(parsed)
    }

    static func isTrustedFrame(isMainFrame: Bool, scheme: String, host: String, port: Int) -> Bool {
        isMainFrame
            && scheme.lowercased() == "https"
            && host.lowercased() == "chatgpt.com"
            && (port == 0 || port == 443)
    }
}
