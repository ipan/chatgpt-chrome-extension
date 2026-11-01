import Foundation
import WebKit
import XCTest
@testable import ChatGPTMac

/// Synthetic DOM integration coverage, not a claim about the authenticated live website.
@MainActor
final class FilteringTests: XCTestCase {
    private let world = WKContentWorld.world(name: "ChatGPTMac.Filter")
    private var webView: WKWebView?
    private var bridge = FilteringBridgeRecorder()


    func testProjectStandaloneAndUnknownClassificationPreservesOtherAreas() async throws {
        try await loadFixture()
        try await eventually("project row hidden") { try await self.hidden("recent-project") }
        try await assertValue("ChatGPTMacFilter.scan()", equals:
                              #"{"project":1,"standalone":1,"unknown":2,"hidden":1}"#)
        for id in ["recent-standalone", "recent-unknown", "recent-gpt-chat", "project-copy", "search-copy", "custom-gpt"] {
            let isHidden = try await hidden(id)
            XCTAssertFalse(isHidden, id)
        }
        let selected = try await value("document.querySelector('#recent-unknown a').getAttribute('aria-current')")
        XCTAssertEqual(selected, #""page""#)
    }

    func testProjectRouteIsPositiveEvidenceButCustomGPTRootIsNot() async throws {
        try await loadFixture()
        try await mutate("document.getElementById('project-area').remove(); document.querySelector('#recent-project a').href = '/g/g-p-example/c/project-1';")
        try await eventually("project route hidden") { try await self.hidden("recent-project") }
        let gptHidden = try await hidden("recent-gpt-chat")
        XCTAssertFalse(gptHidden)
    }

    func testCustomGPTConversationRouteIsUnknownAndRemainsVisible() async throws {
        try await loadFixture()
        try await mutate("document.getElementById('recent-list').insertAdjacentHTML('beforeend', '<li id=custom-gpt-conversation><a href=/g/custom-gpt/c/custom-1>Custom GPT chat</a></li>');")
        try await assertValue("ChatGPTMacFilter.scan().unknown", equals: "3")
        try await assertHidden("custom-gpt-conversation", equals: false)
    }

    func testVerifiedRecentsSiblingGroupsKeepExistingProjectRouteBehavior() async throws {
        let html = Self.verifiedRecentsFixture(rows: """
        <div id="project-row" role="group"><a href="/g/g-p-project-id/c/project-chat-id">Project</a><button aria-label="Conversation options"></button></div>
        <div id="ordinary-row" role="group"><a href="/c/uncertain-chat-id">Chat</a><button aria-label="Conversation options"></button></div>
        <div id="custom-gpt-row" role="group"><a href="/g/custom-gpt-id/c/custom-chat-id">Custom GPT chat</a><button aria-label="Conversation options"></button></div>
        """)
        try await loadFixture(html: html)
        try await eventually("PoC Project route hidden") { try await self.hidden("project-row") }
        try await assertHidden("ordinary-row", equals: false)
        try await assertHidden("custom-gpt-row", equals: false)
        try await assertValue("ChatGPTMacFilter.scan().project", equals: "1")
        try await assertValue("ChatGPTMacFilter.scan().unknown", equals: "2")
    }

    func testVerifiedRecentsInsideSearchOrProjectContainersRemainsVisible() async throws {
        let projectRow = #"<div id="wrapped-project-row" role="group"><a href="/g/g-p-project-id/c/chat">Project</a></div>"#
        let wrappers = [
            (#"<div role="dialog">"#, "</div>"),
            (#"<section data-project-id="project-id">"#, "</section>")
        ]
        for (opening, closing) in wrappers {
            let html = """
            <html><body>\(opening)<section><div>
              <div><button aria-expanded="true">Recents</button></div>
              <div id="recent-root">\(projectRow)</div>
            </div></section>\(closing)<div id="fixture-ready"></div></body></html>
            """
            try await loadFixture(html: html)
            try await assertHidden("wrapped-project-row", equals: false)
        }
    }

    func testVerifiedRecentsCollapseRestoresRowsAndExpansionReappliesFilter() async throws {
        let html = Self.verifiedRecentsFixture(rows:
            #"<div id="project-row" role="group"><a href="/g/g-p-project-id/c/chat">Project</a></div>"#)
        try await loadFixture(html: html)
        try await eventually("initial project route hidden") { try await self.hidden("project-row") }
        try await mutate("document.querySelector('button').setAttribute('aria-expanded', 'false');")
        try await eventually("collapsed Recents restores row") { try await self.hidden("project-row") == false }
        try await mutate("document.querySelector('button').setAttribute('aria-expanded', 'true');")
        try await eventually("expanded Recents reapplies filter") { try await self.hidden("project-row") }
    }

    func testVerifiedRecentsAmbiguityAndUnknownRoutesFailOpenAsASection() async throws {
        let project = #"<div id="project-row" role="group"><a href="/g/g-p-project-id/c/chat">Project</a></div>"#
        let ambiguous = Self.verifiedRecentsFixture(rows: project, additionalButtons: "<button>Recents</button>")
        try await loadFixture(html: ambiguous)
        try await assertHidden("project-row", equals: false)

        let changedRoute = Self.verifiedRecentsFixture(rows: """
        \(project)
        <div id="changed-row" role="group"><a href="/conversation/changed">Unknown route</a></div>
        """)
        try await loadFixture(html: changedRoute)
        try await assertHidden("project-row", equals: false)
        try await assertHidden("changed-row", equals: false)

        let foreignRoute = Self.verifiedRecentsFixture(rows: """
        \(project)
        <div id="foreign-row" role="group"><a href="https://outside.example/g/g-p-project-id/c/chat">External</a></div>
        """)
        try await loadFixture(html: foreignRoute)
        try await assertHidden("project-row", equals: false)
        try await assertHidden("foreign-row", equals: false)
    }

    func testMembershipRemovalAndContradictionRestoreRows() async throws {
        try await loadFixture()
        try await eventually("initial project row hidden") { try await self.hidden("recent-project") }
        try await mutate("document.getElementById('recent-project').setAttribute('data-project-membership', 'standalone');")
        try await eventually("contradictory membership visible") { try await self.hidden("recent-project") == false }
        try await assertValue("ChatGPTMacFilter.scan().unknown", equals: "3")
        try await mutate("document.getElementById('recent-project').removeAttribute('data-project-membership'); document.getElementById('project-copy').remove();")
        try await eventually("removed project evidence visible") { try await self.hidden("recent-project") == false }
    }

    func testDynamicCreateRenameMoveCollapseAndSidebarReplacement() async throws {
        try await loadFixture()
        try await eventually("initial project row hidden") { try await self.hidden("recent-project") }
        try await mutate("document.querySelector('#project-copy a').textContent = 'Renamed'; document.querySelector('#recent-project a').textContent = 'Renamed';")
        try await eventually("renamed row stays hidden") { try await self.hidden("recent-project") }
        try await mutate("document.getElementById('project-area').setAttribute('aria-expanded', 'false');")
        try await eventually("collapsed evidence fails open") { try await self.hidden("recent-project") == false }
        try await mutate("document.getElementById('project-area').setAttribute('aria-expanded', 'true');")
        try await eventually("expanded evidence returns") { try await self.hidden("recent-project") }
        try await mutate("document.head.insertAdjacentHTML('beforeend', '<style>.fixture-collapsed { display: none; }</style>'); document.getElementById('project-area').classList.add('fixture-collapsed');")
        try await eventually("CSS-collapsed evidence fails open") { try await self.hidden("recent-project") == false }
        try await mutate("document.getElementById('project-area').classList.remove('fixture-collapsed');")
        try await eventually("CSS-expanded evidence returns") { try await self.hidden("recent-project") }
        try await mutate("document.getElementById('recent-list').insertAdjacentHTML('beforeend', '<li id=created><a href=/c/new-1>New</a></li>'); document.getElementById('project-list').insertAdjacentHTML('beforeend', '<li id=new-project-copy><a href=/c/new-1>New</a></li>');")
        try await eventually("new project conversation hidden") { try await self.hidden("created") }
        try await mutate("document.getElementById('project-list').appendChild(document.getElementById('created')); document.getElementById('new-project-copy').remove();")
        try await eventually("moved row restored outside recents") { try await self.hidden("created") == false }
        try await mutate("document.getElementById('history').outerHTML = '<section id=history><ul><li id=replacement><a href=/c/project-1>Replacement</a></li></ul></section>'; history.pushState({}, '', '/work');")
        try await eventually("replacement sidebar filtered after work transition") { try await self.hidden("replacement") }
    }

    func testDisableResetAndStopRestoreOnlyOwnedState() async throws {
        try await loadFixture()
        try await eventually("initial project row hidden") { try await self.hidden("recent-project") }
        try await mutate("ChatGPTMacFilter.configure({enabled:false,diagnostics:false});")
        try await assertHidden("recent-project", equals: false)
        try await mutate("ChatGPTMacFilter.configure({enabled:true,diagnostics:false});")
        try await eventually("re-enabled project row hidden") { try await self.hidden("recent-project") }
        try await mutate("ChatGPTMacFilter.reset();")
        try await assertHidden("recent-project", equals: true)
        try await mutate("ChatGPTMacFilter.stop(); document.querySelector('#recent-project a').textContent = 'After stop';")
        try await Task.sleep(for: .milliseconds(160))
        try await assertHidden("recent-project", equals: false)
        try await assertValue("document.getElementById('recent-project').getAttribute('style')", equals: #""color: red""#)
        try await assertValue("document.querySelectorAll('#recent-project a').length", equals: "1")
        try await mutate("document.getElementById('project-copy').remove(); ChatGPTMacFilter.configure({enabled:true,diagnostics:false}); ChatGPTMacFilter.reset();")
        try await assertHidden("recent-project", equals: false)
    }

    func testRepeatedInitializationAndScansAreIdempotent() async throws {
        try await loadFixture()
        try await eventually("initial project row hidden") { try await self.hidden("recent-project") }
        for source in try scriptSources() {
            _ = try await evaluate(source + "\n; 'loaded';")
        }
        try await mutate("ChatGPTMacFilter.scan(); ChatGPTMacFilter.scan();")
        try await assertHidden("recent-project", equals: true)
        try await assertValue("document.querySelectorAll('style[data-chatgptmac-filter-style]').length", equals: "1")
        try await mutate("ChatGPTMacFilter.stop();")
        try await assertHidden("recent-project", equals: false)
        try await assertValue("document.querySelectorAll('style[data-chatgptmac-filter-style]').length", equals: "0")
    }

    func testMalformedForeignAndUnrecognizedRowsFailOpen() async throws {
        let html = """
        <html><body><nav><section aria-label="Recents"><ul>
        <li id="foreign"><a href="https://example.com/g/project/c/x">Foreign</a></li>
        <li id="malformed"><a href="/g/project/c/">Malformed</a></li>
        <li id="plain"><a href="/c/x">Unknown</a></li>
        </ul></section><section aria-label="Projects"><a href="/g/custom-gpt">GPT only</a></section></nav>
        <main><a id="outside" href="/g/project/c/other">Project route elsewhere</a></main>
        <div id="fixture-ready"></div></body></html>
        """
        try await loadFixture(html: html)
        try await eventually("labelled recents recognized") { try await self.value("ChatGPTMacFilter.scan().unknown") == "1" }
        for id in ["foreign", "malformed", "outside"] {
            try await assertHidden(id, equals: false)
        }
        try await assertHidden("plain", equals: false)
        try await mutate("document.querySelector('section[aria-label=Recents]').removeAttribute('aria-label');")
        try await eventually("unrecognized recents is not classified") { try await self.value("ChatGPTMacFilter.scan().unknown") == "0" }
    }

    func testNestedSearchAndProjectRowsNeverHideOrHideBroadAncestors() async throws {
        try await loadFixture()
        try await mutate("""
        document.getElementById('recent-list').insertAdjacentHTML('beforeend', '<li id="search-only-row"><a href="/c/search-only">Search-only conversation</a></li>');
        document.querySelector('#search-area ul').insertAdjacentHTML('beforeend', '<li id="search-only-copy"><a href="/c/search-only">Search result</a></li>');
        document.getElementById('project-area').appendChild(document.getElementById('search-area'));
        document.getElementById('history').appendChild(document.getElementById('project-area'));
        """)
        try await eventually("recents project still filtered") { try await self.hidden("recent-project") }
        try await assertValue("ChatGPTMacFilter.scan().project", equals: "1")
        for id in ["history", "recent-list", "project-area", "project-copy", "search-area", "search-copy", "search-only-row", "search-only-copy"] {
            try await assertHidden(id, equals: false)
        }
    }

    func testUnapprovedOriginsNeverInstallAPIOrModifyDOM() async throws {
        for origin in ["https://example.com", "http://chatgpt.com", "https://chatgpt.com:444", "https://sub.chatgpt.com"] {
            try await loadFixture(baseURL: URL(string: origin)!, waitForAPI: false)
            try await assertValue("typeof globalThis.ChatGPTMacFilter", equals: #""undefined""#)
            try await assertHidden("recent-project", equals: false)
        }
    }

    func testConfigurationBeforeDOMReadyIsHonored() async throws {
        try await loadFixture(preconfigure: "ChatGPTMacFilter.configure({enabled:false,diagnostics:false});")
        try await assertHidden("recent-project", equals: false)
        try await assertValue("ChatGPTMacFilter.scan().hidden", equals: "0")
        try await mutate("ChatGPTMacFilter.configure({enabled:true,diagnostics:false});")
        try await eventually("configured filtering applies") { try await self.hidden("recent-project") }
    }
    func testBridgeEmitsOnlyChangedAggregateCountsAndOneReady() async throws {
        try await loadFixture()
        try await eventually("statistics received") { self.bridge.messages.contains { $0["type"] as? String == "statistics" } }
        try await Task.sleep(for: .milliseconds(160))
        let count = bridge.messages.count
        for source in try scriptSources() { _ = try await evaluate(source + "\n; 'loaded';") }
        try await mutate("ChatGPTMacFilter.scan(); ChatGPTMacFilter.scan();")
        try await Task.sleep(for: .milliseconds(160))
        XCTAssertEqual(bridge.messages.count, count)
        XCTAssertEqual(bridge.messages.filter { $0["type"] as? String == "ready" }.count, 1)
        for message in bridge.messages {
            let expected: Set<String> = message["type"] as? String == "ready"
                ? ["type"] : ["type", "project", "standalone", "unknown", "hidden"]
            XCTAssertEqual(Set(message.keys), expected)
        }
        try await mutate("ChatGPTMacFilter.configure({enabled:false,diagnostics:false});")
        try await eventually("disabled counts received") { self.bridge.messages.last?["hidden"] as? Int == 0 }
    }

    func testDiagnosticsAreOptInAndContainOnlyAggregateCounts() async throws {
        try await loadFixture()
        try await mutate("globalThis.diagnosticCalls = []; console.info = (...args) => diagnosticCalls.push(args); ChatGPTMacFilter.scan();")
        try await assertValue("diagnosticCalls.length", equals: "0")
        try await mutate("ChatGPTMacFilter.configure({enabled:true,diagnostics:true});")
        try await assertValue("diagnosticCalls.length", equals: "1")
        try await assertValue("diagnosticCalls[0][1]", equals:
                              #"{"project":1,"standalone":1,"unknown":2,"hidden":1}"#)
        try await mutate("ChatGPTMacFilter.configure({enabled:true,diagnostics:false}); ChatGPTMacFilter.configure({enabled:false,diagnostics:false});")
        try await assertValue("diagnosticCalls.length", equals: "1")
    }

    func testDraftFocusSelectionAndPreexistingMarkerArePreserved() async throws {
        try await loadFixture()
        try await mutate("ChatGPTMacFilter.configure({enabled:false}); const input = document.querySelector('input'); input.value = 'unsent draft'; input.focus(); input.setSelectionRange(2, 5); document.getElementById('recent-project').setAttribute('data-chatgptmac-filter-hidden', 'page-owned'); ChatGPTMacFilter.configure({enabled:true});")
        try await assertHidden("recent-project", equals: true)
        try await assertValue("document.activeElement === document.querySelector('input')", equals: "true")
        try await assertValue("document.querySelector('input').value", equals: #""unsent draft""#)
        try await assertValue("[document.querySelector('input').selectionStart, document.querySelector('input').selectionEnd]", equals: "[2,5]")
        try await mutate("ChatGPTMacFilter.configure({enabled:false});")
        try await assertValue("document.getElementById('recent-project').getAttribute('data-chatgptmac-filter-hidden')", equals: #""page-owned""#)
    }
    func testHrefChangesDiscardPreviouslyVerifiedMembership() async throws {
        try await loadFixture()
        try await eventually("initial project row hidden") { try await self.hidden("recent-project") }
        try await mutate("document.querySelector('#recent-project a').href = '/c/different-unknown';")
        try await eventually("replacement identity visible") { try await self.hidden("recent-project") == false }
        try await mutate("document.querySelector('#recent-project a').href = '/c/project-1';")
        try await eventually("current identity reclassified") { try await self.hidden("recent-project") }
    }

    func testAnchorRowsAndAriaLabelledRecentsAreSupported() async throws {
        let html = """
        <html><body><nav><section id="labelled-recents" aria-labelledby="recents-heading">
        <h2 id="recents-heading">Recents</h2>
        <a id="anchor-row" href="/c/p">Project</a>
        <a id="unknown-anchor" href="/c/u">Unknown</a>
        </section><section aria-label="Projects"><a id="project-link" href="/c/p">Project</a></section>
        </nav><div id="fixture-ready"></div></body></html>
        """
        try await loadFixture(html: html)
        try await eventually("anchor row filtered") { try await self.hidden("anchor-row") }
        for id in ["labelled-recents", "unknown-anchor", "project-link"] {
            try await assertHidden(id, equals: false)
        }
    }

    func testExplicitHTTPSDefaultPortIsAllowed() async throws {
        try await loadFixture(baseURL: URL(string: "https://chatgpt.com:443")!)
        try await eventually("approved default port filtered") { try await self.hidden("recent-project") }
    }



    private func scriptSources() throws -> [String] {
        let names = ["ConversationClassifier", "SidebarFilter", "SidebarObserver"]
        let sourceDirectory = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("Filtering")
        return try names.map { name in
            let bundled = Bundle.main.url(forResource: name, withExtension: "js", subdirectory: "Filtering")
                ?? Bundle.main.url(forResource: name, withExtension: "js")
            return try String(contentsOf: bundled ?? sourceDirectory.appendingPathComponent(name + ".js"), encoding: .utf8)
        }
    }

    private func loadFixture(html: String? = nil, baseURL: URL = URL(string: "https://chatgpt.com")!, waitForAPI: Bool = true, preconfigure: String? = nil) async throws {
        webView?.stopLoading()
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        bridge = FilteringBridgeRecorder()
        configuration.userContentController.add(bridge, contentWorld: world, name: "filterBridge")
        for source in try scriptSources() {
            configuration.userContentController.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true, in: world))
        }
        if let preconfigure {
            configuration.userContentController.addUserScript(WKUserScript(source: preconfigure, injectionTime: .atDocumentStart, forMainFrameOnly: true, in: world))
        }
        let view = WKWebView(frame: CGRect(x: 0, y: 0, width: 800, height: 600), configuration: configuration)
        let contentWorld = world
        webView = view
        addTeardownBlock { @MainActor in
            view.stopLoading()
            view.configuration.userContentController.removeAllUserScripts()
            view.configuration.userContentController.removeScriptMessageHandler(forName: "filterBridge", contentWorld: contentWorld)
        }
        view.loadHTMLString(html ?? Self.fixture, baseURL: baseURL)
        try await eventually("fixture loaded") {
            (try? await self.value("document.readyState !== 'loading' && !!document.getElementById('fixture-ready')")) == "true"
        }
        if waitForAPI {
            try await eventually("filter initialized") {
                try await self.value("typeof globalThis.ChatGPTMacFilter === 'object'") == "true"
            }
            try await mutate("ChatGPTMacFilter.scan();")
        }
    }

    private func evaluate(_ script: String) async throws -> String {
        let view = try XCTUnwrap(webView)
        return try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<String, Error>) in
            view.evaluateJavaScript(script, in: nil, in: world) { result in
                switch result {
                case .success(let value): continuation.resume(returning: value as? String ?? "undefined")
                case .failure(let error): continuation.resume(throwing: error)
                }
            }
        }
    }

    private func value(_ expression: String) async throws -> String {
        try await evaluate("JSON.stringify(\(expression))")
    }

    private func mutate(_ statements: String) async throws {
        _ = try await evaluate("(() => { \(statements) return 'changed'; })()")
    }

    private func hidden(_ id: String) async throws -> Bool {
        try await value("getComputedStyle(document.getElementById('\(id)')).display === 'none'") == "true"
    }

    private func assertValue(_ expression: String, equals expected: String, file: StaticString = #filePath, line: UInt = #line) async throws {
        let actual = try await value(expression)
        XCTAssertEqual(actual, expected, file: file, line: line)
    }

    private func assertHidden(_ id: String, equals expected: Bool, file: StaticString = #filePath, line: UInt = #line) async throws {
        let actual = try await hidden(id)
        XCTAssertEqual(actual, expected, id, file: file, line: line)
    }

    private func eventually(_ description: String, condition: @MainActor () async throws -> Bool) async throws {
        let deadline = ContinuousClock.now.advanced(by: .seconds(4))
        while ContinuousClock.now < deadline {
            if try await condition() { return }
            try await Task.sleep(for: .milliseconds(25))
        }
        XCTFail("Timed out: \(description)")
        throw NSError(domain: "FilteringTests.Timeout", code: 1, userInfo: [NSLocalizedDescriptionKey: description])
    }


    private static func verifiedRecentsFixture(rows: String, expanded: Bool = true, additionalButtons: String = "") -> String {
        """
        <!doctype html><html><body><section><div>
          <div><button aria-expanded="\(expanded)">Recents</button>\(additionalButtons)</div>
          <div id="verified-recent-root">\(rows)</div>
        </div></section><div id="fixture-ready"></div></body></html>
        """
    }
    private static let fixture = """
    <!doctype html><html><head><title>Local synthetic fixture</title></head><body>
    <nav aria-label="Sidebar" data-testid="sidebar">
      <section id="history"><h2>Recents</h2><ul id="recent-list">
        <li id="recent-project" style="color: red"><a href="/c/project-1">Project chat</a></li>
        <li id="recent-standalone" data-project-membership="standalone"><a href="/c/standalone-1">Standalone</a></li>
        <li id="recent-unknown"><a href="/c/unknown-1" aria-current="page">Unknown</a></li>
        <li id="recent-gpt-chat"><a href="/c/gpt-chat-1">GPT chat, membership unknown</a></li>
      </ul></section>
      <section id="project-area" data-testid="project-conversations" aria-expanded="true"><h2>Projects</h2><ul id="project-list">
        <li id="project-copy"><a href="/c/project-1">Project chat</a></li>
      </ul></section>
      <a id="custom-gpt" href="/g/g-custom-gpt">Custom GPT</a>
    </nav>
    <div role="dialog" id="search-area"><div data-testid="search-results"><ul>
      <li id="search-copy"><a href="/c/project-1">Project search result</a></li>
    </ul></div></div>
    <input value="preserved draft"><div id="fixture-ready"></div>
    </body></html>
    """
}

@MainActor
private final class FilteringBridgeRecorder: NSObject, WKScriptMessageHandler {
    var messages: [[String: Any]] = []

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if let body = message.body as? [String: Any] { messages.append(body) }
    }
}
