import Combine
import Foundation

@MainActor
final class AppState: ObservableObject {
    let browser: WebViewManager

    init(initialURL: URL? = URL(string: "https://chatgpt.com")) {
        browser = WebViewManager(settings: FilterSettings(), initialURL: initialURL)
    }
}
