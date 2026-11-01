import SwiftUI

@main
struct ChatGPTMacApp: App {
    @StateObject private var state = AppState()

    var body: some Scene {
        WindowGroup("ChatGPT") {
            MainWindow(state: state)
                .frame(minWidth: 760, minHeight: 560)
        }
        .commands {
            ChatGPTCommands(state: state)
        }

        Settings {
            SettingsView(settings: state.browser.settings,
                         reload: state.browser.reload,
                         resetMembership: state.browser.resetMembership)
        }
    }
}
