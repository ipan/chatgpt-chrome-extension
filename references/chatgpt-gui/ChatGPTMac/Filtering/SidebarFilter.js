(() => {
    'use strict';
    if (location.protocol !== 'https:' || location.hostname !== 'chatgpt.com' ||
        (location.port !== '' && location.port !== '443') || window.top !== window) return;
    if (globalThis.ChatGPTMacFilter || !globalThis.ChatGPTMacConversationClassifier) return;

    const marker = 'data-chatgptmac-filter-hidden';
    const token = 'owned-' + Math.random().toString(36).slice(2);
    const ownedRows = new Map();
    const ownedStyles = new WeakSet();
    let style = null;
    let enabled = true;
    let diagnostics = false;
    let stopped = false;
    let observerStarter = null;
    let observerCleanup = null;
    let lastStatistics = '';
    let lastDiagnosticStatistics = '';
    let announcedReady = false;
    let scanning = false;
    const emptyStatistics = () => ({ project: 0, standalone: 0, unknown: 0, hidden: 0 });

    function post(message) {
        try { window.webkit?.messageHandlers?.filterBridge?.postMessage(message); } catch (_) { /* Native bridge may be absent. */ }
    }

    function report(statistics) {
        const encoded = JSON.stringify(statistics);
        if (encoded !== lastStatistics) {
            lastStatistics = encoded;
            post({ type: 'statistics', ...statistics });
        }
        if (diagnostics && encoded !== lastDiagnosticStatistics) {
            lastDiagnosticStatistics = encoded;
            console.info('ChatGPTMac filtering statistics', statistics);
        }
        return statistics;
    }

    function restore(row) {
        const prior = ownedRows.get(row);
        if (!prior) return;
        // If the page replaced our marker itself, leave that new page state alone.
        if (row.getAttribute(marker) === token) {
            if (prior.present) row.setAttribute(marker, prior.value);
            else row.removeAttribute(marker);
        }
        ownedRows.delete(row);
    }

    function restoreAll() {
        for (const row of ownedRows.keys()) restore(row);
        if (style) { style.remove(); style = null; }
    }

    function ensureStyle() {
        if (style?.isConnected) return;
        style = document.createElement('style');
        style.setAttribute('data-chatgptmac-filter-style', '');
        style.textContent = '[' + marker + '="' + token + '"] { display: none !important; }';
        ownedStyles.add(style);
        (document.head || document.documentElement).appendChild(style);
    }

    function scan() {
        if (stopped || scanning || !document.documentElement) return emptyStatistics();
        scanning = true;
        try {
            const rows = globalThis.ChatGPTMacConversationClassifier.collect(ownedRows);
            const desired = new Set(enabled ? rows.filter(row => row.membership === 'PROJECT').map(row => row.element) : []);
            for (const row of ownedRows.keys()) {
                if (!desired.has(row) || !row.isConnected) restore(row);
            }
            const statistics = emptyStatistics();
            for (const { element, membership } of rows) {
                if (membership === 'PROJECT') statistics.project++;
                else if (membership === 'STANDALONE') statistics.standalone++;
                else statistics.unknown++;
                if (!desired.has(element)) continue;
                ensureStyle();
                if (!ownedRows.has(element)) {
                    ownedRows.set(element, { present: element.hasAttribute(marker), value: element.getAttribute(marker) });
                }
                if (element.getAttribute(marker) !== token) element.setAttribute(marker, token);
                statistics.hidden++;
            }
            if (!ownedRows.size && style) { style.remove(); style = null; }
            return report(statistics);
        } catch (_) {
            // An unsupported or changing DOM must restore everything, not leave a
            // previously verified conversation hidden using obsolete evidence.
            restoreAll();
            return report(emptyStatistics());
        } finally {
            scanning = false;
        }
    }

    function start() {
        stopped = false;
        if (!observerCleanup && observerStarter) observerCleanup = observerStarter();
    }

    function configure(options) {
        if (options && typeof options.enabled === 'boolean') enabled = options.enabled;
        if (options && typeof options.diagnostics === 'boolean') {
            diagnostics = options.diagnostics;
            if (!diagnostics) lastDiagnosticStatistics = '';
        }
        // Diagnostics intentionally never emits titles, URLs, IDs or page text.
        // Aggregate statistics remain available even with diagnostics disabled.
        start();
        if (document.readyState !== 'loading') scan();
    }

    function reset() {
        restoreAll();
        // No membership cache exists: discard derived styling, then immediately
        // reclassify from the current DOM without retaining old evidence.
        return scan();
    }

    function stop() {
        stopped = true;
        if (observerCleanup) observerCleanup();
        observerCleanup = null;
        restoreAll();
        return report(emptyStatistics());
    }

    globalThis.ChatGPTMacFilter = Object.freeze({ configure, reset, stop, scan });
    globalThis.__ChatGPTMacFilterRuntime = Object.freeze({
        installObserver(starter) {
            if (observerStarter) return;
            observerStarter = starter;
            start();
            if (!announcedReady) { announcedReady = true; post({ type: 'ready' }); }
        },
        scan,
        isOwnedMutation(record) {
            if (record.type === 'attributes' && record.attributeName === marker) return true;
            if (ownedStyles.has(record.target) || ownedStyles.has(record.target.parentNode)) return true;
            if (record.type === 'childList') {
                const nodes = [...record.addedNodes, ...record.removedNodes];
                return nodes.length > 0 && nodes.every(node => ownedStyles.has(node));
            }
            return false;
        }
    });
})();
