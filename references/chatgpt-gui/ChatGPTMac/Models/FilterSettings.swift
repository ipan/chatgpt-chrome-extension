import Combine
import Foundation

@MainActor
final class FilterSettings: ObservableObject {
    @Published var enabled: Bool {
        didSet { defaults.set(enabled, forKey: Self.enabledKey) }
    }

    @Published var diagnostics: Bool {
        didSet { defaults.set(diagnostics, forKey: Self.diagnosticsKey) }
    }
    @Published var statistics: FilterStatistics = .zero


    private static let enabledKey = "ChatGPTMac.Filter.enabled"
    private static let diagnosticsKey = "ChatGPTMac.Filter.diagnostics"
    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        enabled = defaults.object(forKey: Self.enabledKey) as? Bool ?? true
        diagnostics = defaults.object(forKey: Self.diagnosticsKey) as? Bool ?? false
    }
}
