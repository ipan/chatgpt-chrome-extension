import type { Membership, MembershipEvidence } from '../../shared/types';
import type { SidebarAdapter, SidebarScan } from './types';

interface ParsedRoute {
  conversationId: string;
  membership: Membership;
  source: MembershipEvidence['source'];
  reason: string;
}

interface RecentsCandidate {
  root: HTMLElement;
  anchors: HTMLAnchorElement[];
  routes: ParsedRoute[];
}

function unavailable(reason: string): SidebarScan {
  return { supported: false, reason, rows: [], observations: [], evidenceSources: [] };
}

function parseConversationRoute(anchor: HTMLAnchorElement, document: Document): ParsedRoute | null {
  try {
    const url = new URL(anchor.getAttribute('href') ?? '', document.location.origin);
    if (url.origin !== 'https://chatgpt.com') return null;

    const projectMatch = /^\/g\/([^/]+)\/c\/([^/]+)\/?$/.exec(url.pathname);
    if (projectMatch) {
      const [projectContext, chatId] = [projectMatch[1], projectMatch[2]];
      if (projectContext.startsWith('g-p-')) {
        return {
          conversationId: `/c/${chatId}`,
          membership: 'PROJECT',
          source: 'chatgpt-project-route',
          reason: 'Rendered Recents link carries an observed g-p Project route prefix',
        };
      }
      return {
        conversationId: `/c/${chatId}`,
        membership: 'UNKNOWN',
        source: 'chatgpt-conversation-route',
        reason: 'Non-Project g route does not establish membership',
      };
    }

    const conversationMatch = /^\/c\/([^/]+)\/?$/.exec(url.pathname);
    if (!conversationMatch) return null;
    return {
      conversationId: `/c/${conversationMatch[1]}`,
      membership: 'UNKNOWN',
      source: 'chatgpt-conversation-route',
      reason: 'A /c/ route does not prove absence from every Project',
    };
  } catch {
    return null;
  }
}

function findRecentsCandidate(document: Document): RecentsCandidate | null {
  const headings = [...document.querySelectorAll<HTMLButtonElement>('button')]
    .filter((button) => button.textContent?.replace(/\s+/g, ' ').trim() === 'Recents');
  if (headings.length !== 1) return null;
  const heading = headings[0];
  if (heading.getAttribute('aria-expanded') !== 'true') return null;

  const candidates: RecentsCandidate[] = [];
  for (let ancestor = heading.parentElement; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor.children.length !== 2 || !ancestor.children[0].contains(heading)) continue;
    const root = ancestor.children[1] as HTMLElement;
    const anchors = [...root.querySelectorAll<HTMLAnchorElement>('a[href]')];
    if (!anchors.length) continue;
    const routes = anchors.map((anchor) => parseConversationRoute(anchor, document));
    if (routes.some((route) => route === null)) continue;
    candidates.push({ root, anchors, routes: routes as ParsedRoute[] });
  }
  return candidates.length === 1 ? candidates[0] : null;
}

export const chatgptAdapter: SidebarAdapter = {
  scan(document): SidebarScan {
    if (document.location.origin !== 'https://chatgpt.com') {
      return unavailable('This document is not on https://chatgpt.com');
    }
    const candidate = findRecentsCandidate(document);
    if (!candidate) {
      return unavailable('Unique expanded Recents section with recognized conversation routes was not found');
    }

    const rows = [];
    const observations: MembershipEvidence[] = [];
    for (const [index, anchor] of candidate.anchors.entries()) {
      const group = anchor.closest<HTMLElement>('[role="group"]');
      const listItem = anchor.closest<HTMLElement>('[role="listitem"]');
      // The draggable listitem owns the generated separator. Hiding only its
      // inner group leaves that separator in layout for every hidden chat.
      const row = listItem && listItem !== candidate.root && candidate.root.contains(listItem)
        && listItem.querySelectorAll('a[href]').length === 1 ? listItem : group;
      if (!row || row === candidate.root || !candidate.root.contains(row) || row.querySelectorAll('a[href]').length !== 1) {
        return unavailable('A Recents conversation row did not match the observed single-conversation structure');
      }
      const route = candidate.routes[index];
      rows.push({ element: row, conversationId: route.conversationId });
      observations.push({
        conversationId: route.conversationId,
        membership: route.membership,
        source: route.source,
        pageUrl: document.location.href,
        observedAt: Date.now(),
        reason: route.reason,
      });
    }
    const evidenceSources = [...new Set(observations.map((item) => item.source))];
    return {
      supported: true,
      reason: 'Recents section and conversation routes match directly observed ChatGPT markup',
      recentsRoot: candidate.root,
      rows,
      observations,
      evidenceSources,
    };
  },
};
