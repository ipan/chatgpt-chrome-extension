import type { MembershipEvidence, Membership } from '../../shared/types';
import type { SidebarAdapter, SidebarScan } from './types';

function conversationId(anchor: HTMLAnchorElement | null): string | null {
  if (!anchor) return null;
  try {
    const url = new URL(anchor.getAttribute('href') ?? '', 'https://chatgpt.com');
    if (url.origin !== 'https://chatgpt.com') return null;
    const match = /^\/c\/([A-Za-z0-9_-]+)\/?$/.exec(url.pathname);
    return match ? `/c/${match[1]}` : null;
  } catch {
    return null;
  }
}

export function createFixtureAdapter(now: () => number = Date.now): SidebarAdapter {
  return {
    scan(document): SidebarScan {
      if (document.documentElement.dataset.recentsFixture !== 'true') {
        return { supported: false, reason: 'Synthetic fixture adapter not enabled', rows: [], observations: [], evidenceSources: [] };
      }
      const recentsRoot = document.querySelector<HTMLElement>('[data-fixture-recents]');
      if (!recentsRoot) {
        return { supported: false, reason: 'Fixture Recents region not found', rows: [], observations: [], evidenceSources: [] };
      }
      const observations: MembershipEvidence[] = [];
      const addEvidence = (id: string | null, membership: Membership, source: MembershipEvidence['source'], reason: string) => {
        if (!id) return;
        observations.push({
          conversationId: id,
          membership,
          source,
          pageUrl: document.location?.href ?? 'about:blank',
          observedAt: now(),
          reason,
        });
      };
      for (const element of document.querySelectorAll<HTMLElement>('[data-fixture-projects] [data-conversation-row]')) {
        addEvidence(conversationId(element.querySelector('a[href]')), 'PROJECT', 'fixture', 'Present in synthetic Project conversation list');
      }
      const rows = [...recentsRoot.querySelectorAll<HTMLElement>('[data-conversation-row]')].map((element) => {
        const id = conversationId(element.querySelector('a[href]'));
        const membership = element.dataset.fixtureMembership;
        if (membership === 'PROJECT') addEvidence(id, 'PROJECT', 'fixture', 'Explicit synthetic Project-membership annotation');
        if (membership === 'STANDALONE') addEvidence(id, 'STANDALONE', 'fixture', 'Explicit synthetic standalone annotation');
        return { element, conversationId: id };
      });
      return {
        supported: true,
        reason: 'Synthetic fixture evidence only; not a ChatGPT DOM adapter',
        recentsRoot,
        rows,
        observations,
        evidenceSources: observations.length ? ['synthetic fixture annotation'] : [],
      };
    },
  };
}
