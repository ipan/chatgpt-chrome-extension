import SwiftUI

struct SettingsView: View {
    @ObservedObject var settings: FilterSettings
    let reload: () -> Void
    let resetMembership: () -> Void

    var body: some View {
        Form {
            Toggle("Hide Project conversations from Recents", isOn: $settings.enabled)
            Toggle("Enable diagnostic logging", isOn: $settings.diagnostics)
            Section("Filtering statistics") {
                LabeledContent("Project conversations hidden", value: "\(settings.statistics.hidden)")
                LabeledContent("Standalone conversations", value: "\(settings.statistics.standalone)")
                LabeledContent("Unknown membership (shown)", value: "\(settings.statistics.unknown)")
            }
            Section {
                Button("Reset locally observed membership") { resetMembership() }
                Button("Reload ChatGPT", action: reload)
            }
        }
        .formStyle(.grouped)
        .padding(20)
        .frame(width: 440)
    }
}
