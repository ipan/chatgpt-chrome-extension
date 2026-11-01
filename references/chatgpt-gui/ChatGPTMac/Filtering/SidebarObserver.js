(() => {
    'use strict';
    if (location.protocol !== 'https:' || location.hostname !== 'chatgpt.com' ||
        (location.port !== '' && location.port !== '443') || window.top !== window) return;
    const runtime = globalThis.__ChatGPTMacFilterRuntime;
    if (!runtime) return;

    runtime.installObserver(() => {
        let pending = null;
        let disposed = false;
        let lastURL = location.href;
        const schedule = () => {
            if (disposed || pending !== null) return;
            pending = setTimeout(() => {
                pending = null;
                if (!disposed) runtime.scan();
            }, 80);
        };
        const observer = new MutationObserver(records => {
            if (records.some(record => !runtime.isOwnedMutation(record))) schedule();
        });
        observer.observe(document, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
            attributeFilter: [
                'href', 'hidden', 'aria-hidden', 'aria-expanded', 'aria-label',
                'aria-labelledby', 'id', 'data-testid', 'data-project-id',
                'data-project-membership', 'data-is-project-conversation',
                'style', 'class', 'open', 'role'
            ]
        });
        const ready = () => schedule();
        document.addEventListener('DOMContentLoaded', ready, { once: true });
        window.addEventListener('popstate', schedule);
        window.addEventListener('hashchange', schedule);
        window.addEventListener('pageshow', schedule);
        // Isolated worlds cannot reliably see the page world's history method
        // replacements. Compare only the URL; never poll or retain conversation data.
        const urlTimer = setInterval(() => {
            if (location.href !== lastURL) { lastURL = location.href; schedule(); }
        }, 750);
        if (document.readyState !== 'loading') schedule();

        return () => {
            disposed = true;
            observer.disconnect();
            clearTimeout(pending);
            clearInterval(urlTimer);
            document.removeEventListener('DOMContentLoaded', ready);
            window.removeEventListener('popstate', schedule);
            window.removeEventListener('hashchange', schedule);
            window.removeEventListener('pageshow', schedule);
        };
    });
})();
