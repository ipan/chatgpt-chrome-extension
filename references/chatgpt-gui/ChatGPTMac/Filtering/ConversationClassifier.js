(() => {
    'use strict';
    if (location.protocol !== 'https:' || location.hostname !== 'chatgpt.com' ||
        (location.port !== '' && location.port !== '443') || window.top !== window) return;
    if (globalThis.ChatGPTMacConversationClassifier) return;

    // These are deliberately structural adapters, not conversation-title heuristics.
    const projectSelector = [
        '[data-testid="project-conversations"]', '[data-testid="project-history"]',
        'section[data-project-id]', 'section[aria-label="Projects"]',
        'section[aria-label="Project conversations"]', 'nav[aria-label="Project conversations"]',
        '[role="region"][aria-label="Project conversations"]'
    ].join(',');
    const searchSelector = [
        '[role="dialog"]', '[role="search"]', '[data-testid="search-results"]',
        '[data-testid="conversation-search"]', '[aria-label="Search results"]'
    ].join(',');
    const recentsSelector = [
        '#history', '[data-testid="history"]', '[data-testid="conversation-history"]',
        '[data-testid="recents"]', 'nav[aria-label="Recents"]',
        'nav[aria-label="Chat history"]', '[role="navigation"][aria-label="Recents"]'
    ].join(',');
    const recentLabels = new Set(['Recents', 'Recent chats', 'Chat history']);

    function conversation(link) {
        try {
            const url = new URL(link.getAttribute('href') || '', document.location.origin);
            if (url.origin !== 'https://chatgpt.com' || url.username || url.password) return null;
            const match = url.pathname.match(/^\/(?:g\/([^/]+)\/)?c\/([^/]+)\/?$/);
            return match ? { id: match[2], projectRoute: match[1]?.startsWith('g-p-') === true } : null;
        } catch (_) {
            return null;
        }
    }


    function evidenceAvailable(element, ownedRows, visibility) {
        for (let node = element; node instanceof Element; node = node.parentElement) {
            if (node.hidden || node.getAttribute('aria-hidden') === 'true' ||
                node.getAttribute('aria-expanded') === 'false' ||
                (node.tagName === 'DETAILS' && !node.open)) return false;
            // Ignore our own display rule, but honor page-owned CSS collapse. Styles
            // are read at most once per element per scan, never persisted as evidence.
            if (ownedRows.has(node)) continue;
            if (!visibility.has(node)) {
                const css = getComputedStyle(node);
                visibility.set(node, css.display !== 'none' && css.visibility !== 'hidden' && css.visibility !== 'collapse');
            }
            if (!visibility.get(node)) return false;
        }
        return true;
    }

    function recentRoots() {
        const roots = new Set(document.querySelectorAll(recentsSelector));
        for (const section of document.querySelectorAll('section, [role="region"]')) {
            if (!section.closest('nav, aside, [data-testid="sidebar"]')) continue;
            let label = section.getAttribute('aria-label');
            if (!label) {
                const ids = (section.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
                label = ids.map(id => document.getElementById(id)?.textContent || '').join(' ');
            }
            if (recentLabels.has((label || '').trim())) roots.add(section);
        }
        return Array.from(roots).filter(root => !root.closest(projectSelector + ',' + searchSelector));
    }

    function rowFor(link, root) {
        const wrapper = link.closest('li, [role="listitem"], [data-testid="conversation-row"], [data-conversation-row]');
        // Never climb into a list/section or a multi-conversation ancestor. An anchor
        // itself is the row in ChatGPT layouts without an explicit row wrapper.
        if (wrapper && wrapper !== root && root.contains(wrapper) &&
            !wrapper.querySelector('nav, section, ul, ol, h1, h2, h3, [role="navigation"], [role="search"], [role="dialog"]') &&
            Array.from(wrapper.querySelectorAll('a[href]')).filter(item => conversation(item)).length === 1) {
            return wrapper;
        }
        return link;
    }

    function explicitStandalone(link, row) {
        return [link, row].some(element => element &&
            (element.getAttribute('data-project-membership') === 'standalone' ||
             element.getAttribute('data-is-project-conversation') === 'false'));
    }
    function verifiedRecentsCandidate() {
        const buttons = Array.from(document.querySelectorAll('button')).filter(button =>
            (button.textContent || '').replace(/\s+/g, ' ').trim() === 'Recents');
        if (buttons.length === 0) return { status: 'absent' };
        if (buttons.length !== 1 || buttons[0].getAttribute('aria-expanded') !== 'true') {
            return { status: 'unsupported' };
        }

        const heading = buttons[0];
        const candidates = [];
        for (let ancestor = heading.parentElement; ancestor; ancestor = ancestor.parentElement) {
            if (ancestor.children.length !== 2 || !ancestor.children[0].contains(heading)) continue;
            const root = ancestor.children[1];
            const anchors = Array.from(root.querySelectorAll('a[href]'));
            if (!anchors.length) continue;
            const routes = anchors.map(conversation);
            if (routes.some(route => route === null)) continue;
            candidates.push({ root, anchors, routes });
        }
        if (candidates.length !== 1) return { status: 'unsupported' };

        const { root, anchors, routes } = candidates[0];
        const rows = [];
        for (let index = 0; index < anchors.length; index++) {
            const row = anchors[index].closest('[role="group"]');
            if (!row || !root.contains(row) || row.querySelectorAll('a[href]').length !== 1) {
                return { status: 'unsupported' };
            }
            rows.push({ element: row, info: routes[index] });
        }
        return { status: 'supported', rows };
    }


    function collect(ownedRows = new Set()) {
        // All evidence and IDs exist only for this scan. Collapse/removal, account
        // switches and React node replacement therefore cannot retain stale membership.
        const evidence = new Map();
        const visibility = new WeakMap();
        const add = (id, kind) => {
            let entry = evidence.get(id);
            if (!entry) { entry = { project: false, standalone: false }; evidence.set(id, entry); }
            entry[kind] = true;
        };
        const candidates = new Map();
        const observedRecents = verifiedRecentsCandidate();
        if (observedRecents.status === 'unsupported') return [];
        if (observedRecents.status === 'supported') {
            for (const { element, info } of observedRecents.rows) {
                const link = element.querySelector('a[href]');
                if (!link || link.closest(projectSelector + ',' + searchSelector)) continue;
                candidates.set(element, info);
                if (explicitStandalone(link, element)) add(info.id, 'standalone');
            }
        } else {
            for (const root of recentRoots()) {
                for (const link of root.querySelectorAll('a[href]')) {
                    if (link.closest(projectSelector + ',' + searchSelector)) continue;
                    const info = conversation(link);
                    if (!info) continue;
                    const row = rowFor(link, root);
                    candidates.set(row, info);
                    if (explicitStandalone(link, row)) add(info.id, 'standalone');
                }
            }
        }
        for (const link of document.querySelectorAll('a[href]')) {
            const info = conversation(link);
            if (!info) continue;
            const inProjectSection = link.closest(projectSelector) && !link.closest(searchSelector);
            if ((info.projectRoute || inProjectSection) && evidenceAvailable(link, ownedRows, visibility)) add(info.id, 'project');
            const wrapper = link.closest('li, [role="listitem"], [data-testid="conversation-row"], [data-conversation-row]');
            if (explicitStandalone(link, wrapper)) add(info.id, 'standalone');
        }
        return Array.from(candidates, ([element, info]) => {
            const entry = evidence.get(info.id);
            let membership = 'UNKNOWN';
            if (entry?.project && !entry.standalone) membership = 'PROJECT';
            if (entry?.standalone && !entry.project) membership = 'STANDALONE';
            return { element, membership };
        });
    }

    globalThis.ChatGPTMacConversationClassifier = Object.freeze({ collect });
})();
