import Foundation
import WebKit
import XCTest
@testable import ChatGPTMac

@MainActor
final class PolicyTests: XCTestCase {
    func testOnlyExplicitHTTPSHostsStayEmbedded() throws {
        let embedded = [
            "https://chatgpt.com", "https://chatgpt.com:443/c/123",
            "https://auth.openai.com/authorize", "https://accounts.google.com",
            "https://login.microsoftonline.com", "https://appleid.apple.com"
        ]
        for address in embedded {
            XCTAssertEqual(NavigationPolicy.destination(for: try XCTUnwrap(URL(string: address))), .embedded, address)
        }
        let external = [
            "https://example.com", "https://chatgpt.com.evil.example",
            "https://sub.chatgpt.com", "https://chatgpt.com."
        ]
        for address in external {
            XCTAssertEqual(NavigationPolicy.destination(for: try XCTUnwrap(URL(string: address))), .external, address)
        }
    }

    func testOpenAIAndMicrosoftSignInRedirectsStayInWebViewWithoutBridgeTrust() throws {
        for address in [
            "https://openai.com/", "https://www.openai.com/",
            "https://auth0.openai.com/authorize", "https://setup.auth.openai.com/",
            "https://external.auth.openai.com/authorize", "https://tenant.external.auth.openai.com/callback",
            "https://auth.openai.com/log-in", "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
            "https://login.live.com/oauth20_authorize.srf",
            "https://device.login.microsoftonline.com/"
        ] {
            let url = try XCTUnwrap(URL(string: address))
            XCTAssertEqual(NavigationPolicy.destination(for: url), .embedded, address)
            XCTAssertFalse(NavigationPolicy.isChatGPT(url), address)
            XCTAssertFalse(ScriptMessageHandler.isTrustedFrame(
                isMainFrame: true, scheme: "https", host: try XCTUnwrap(url.host), port: 443))
        }
    }

    func testAuthenticationLookalikesAndUnapprovedFederationRemainExternal() throws {
        for address in [
            "https://auth0.openai.com.evil.example/", "https://openai.com.evil.example/",
            "https://external.auth.openai.com.evil.example/", "https://notauth.openai.com/",
            "https://auth.openai.com.evil.example/", "https://externalauth.openai.com/",
            "https://login.microsoftonline.com.evil.example/", "https://login.live.com.evil.example/",
            "https://device.login.microsoftonline.com.evil.example/",
            "https://notdevice.login.microsoftonline.com/",
            "https://company-idp.example/", "https://unapproved.openai.com/"
        ] {
            XCTAssertEqual(NavigationPolicy.destination(for: try XCTUnwrap(URL(string: address))), .external, address)
        }
    }

    func testUnsafeNavigationIsBlocked() throws {
        for address in [
            "http://chatgpt.com", "javascript:alert(1)", "file:///tmp/index.html",
            "data:text/html,hello", "about:blank", "mailto:user@example.com",
            "https://chatgpt.com:444", "https://example.com:8443",
            "https://user@chatgpt.com", "https://user:password@chatgpt.com",
            "https://@chatgpt.com", "https://chatgpt.com:0",
            "http://external.auth.openai.com/", "https://external.auth.openai.com:444/",
            "https://user:password@external.auth.openai.com/",
            "http://device.login.microsoftonline.com/",
            "https://device.login.microsoftonline.com:444/",
            "https://user:password@device.login.microsoftonline.com/"
        ] {
            XCTAssertEqual(NavigationPolicy.destination(for: try XCTUnwrap(URL(string: address))), .blocked, address)
        }
    }

    func testInjectionTrustIsNarrowerThanEmbeddedNavigation() throws {
        for address in ["https://chatgpt.com", "https://chatgpt.com:443/c/abc"] {
            XCTAssertTrue(NavigationPolicy.isChatGPT(try XCTUnwrap(URL(string: address))))
        }
        for address in [
            "https://auth.openai.com", "https://accounts.google.com", "https://appleid.apple.com",
            "https://login.microsoftonline.com", "https://chatgpt.com.evil.example",
            "https://sub.chatgpt.com", "https://chatgpt.com.", "http://chatgpt.com",
            "https://chatgpt.com:444", "https://user@chatgpt.com"
        ] {
            XCTAssertFalse(NavigationPolicy.isChatGPT(try XCTUnwrap(URL(string: address))), address)
        }
    }

    func testBridgeAcceptsOnlyTrustedMainFrameOrigin() {
        XCTAssertTrue(ScriptMessageHandler.isTrustedFrame(isMainFrame: true, scheme: "https", host: "chatgpt.com", port: 0))
        XCTAssertTrue(ScriptMessageHandler.isTrustedFrame(isMainFrame: true, scheme: "https", host: "chatgpt.com", port: 443))
        XCTAssertFalse(ScriptMessageHandler.isTrustedFrame(isMainFrame: false, scheme: "https", host: "chatgpt.com", port: 443))
        for (scheme, host, port) in [
            ("http", "chatgpt.com", 0), ("https", "auth.openai.com", 443),
            ("https", "chatgpt.com.evil.example", 443), ("https", "sub.chatgpt.com", 443),
            ("https", "chatgpt.com.", 443), ("https", "chatgpt.com", 444),
            ("https", "chatgpt.com", -1), ("", "", 0)
        ] {
            XCTAssertFalse(ScriptMessageHandler.isTrustedFrame(isMainFrame: true, scheme: scheme, host: host, port: port))
        }
    }

    func testReadyMessageRequiresExactSchema() {
        XCTAssertEqual(FilterMessage.parse(["type": "ready"]), .ready)
        let invalidBodies: [Any] = [
            ["type": "ready", "extra": "not allowed"], ["type": "unknown"],
            ["type": true], ["type": 1], [String: Any](), ["ready"], "ready", NSNull()
        ]
        for body in invalidBodies {
            XCTAssertNil(FilterMessage.parse(body))
        }
    }

    func testStatisticsAcceptsZeroAndBoundedIntegerCounts() {
        XCTAssertEqual(FilterMessage.parse(statisticsBody()), .statistics(.zero))
        XCTAssertEqual(
            FilterMessage.parse(statisticsBody(project: 9, standalone: 12, unknown: 3, hidden: 8)),
            .statistics(FilterStatistics(project: 9, standalone: 12, unknown: 3, hidden: 8))
        )
        XCTAssertEqual(
            FilterMessage.parse(statisticsBody(project: 1_000_000, hidden: 1_000_000)),
            .statistics(FilterStatistics(project: 1_000_000, standalone: 0, unknown: 0, hidden: 1_000_000))
        )
    }

    func testStatisticsRejectsMalformedNumericValues() {
        let invalidValues: [Any] = [
            true, NSNumber(value: false), 1.5, "1", NSNull(), -1,
            1_000_001, NSNumber(value: Double.nan), NSNumber(value: Double.infinity),
            NSNumber(value: UInt64.max)
        ]
        for key in ["project", "standalone", "unknown", "hidden"] {
            for value in invalidValues {
                var body = statisticsBody(project: 10)
                body[key] = value
                XCTAssertNil(FilterMessage.parse(body), "Accepted malformed \(key): \(value)")
            }
        }
    }

    func testStatisticsRejectsExtraMissingAndInconsistentCounts() {
        var extra = statisticsBody()
        extra["title"] = "Never accepted"
        XCTAssertNil(FilterMessage.parse(extra))
        for key in ["project", "standalone", "unknown", "hidden"] {
            var missing = statisticsBody()
            missing.removeValue(forKey: key)
            XCTAssertNil(FilterMessage.parse(missing))
        }
        XCTAssertNil(FilterMessage.parse(statisticsBody(project: 2, hidden: 3)))
        XCTAssertNil(FilterMessage.parse(statisticsBody(project: 999_999, standalone: 1, unknown: 1)))
    }

    func testSettingsDefaultsAndChangesRoundTripWithoutGlobalDefaults() throws {
        let suite = "ChatGPTMac.PolicyTests.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        let settings = FilterSettings(defaults: defaults)
        XCTAssertTrue(settings.enabled)
        XCTAssertFalse(settings.diagnostics)

        settings.enabled = false
        settings.diagnostics = true
        let restored = FilterSettings(defaults: defaults)
        XCTAssertFalse(restored.enabled)
        XCTAssertTrue(restored.diagnostics)

        restored.enabled = true
        restored.diagnostics = false
        let restoredAgain = FilterSettings(defaults: defaults)
        XCTAssertTrue(restoredAgain.enabled)
        XCTAssertFalse(restoredAgain.diagnostics)
        XCTAssertEqual(defaults.persistentDomain(forName: suite)?.count, 2)
        XCTAssertTrue(defaults.persistentDomain(forName: suite)?.keys.allSatisfy { $0.hasPrefix("ChatGPTMac.") } == true)
    }

    private func statisticsBody(project: Int = 0, standalone: Int = 0, unknown: Int = 0, hidden: Int = 0) -> [String: Any] {
        ["type": "statistics", "project": project, "standalone": standalone, "unknown": unknown, "hidden": hidden]
    }
}
