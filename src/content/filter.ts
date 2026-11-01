import { MembershipClassifier } from './classifier';
import type { SidebarAdapter } from './adapters/types';
import type { Membership } from '../shared/types';

export const HIDDEN_ATTRIBUTE = 'data-project-recents-hidden';

export interface FilterResult {
  supported: boolean;
  reason: string;
  counts: Record<Membership, number>;
  evidenceSources: string[];
}

function restore(document: Document): void {
  document.querySelectorAll(`[${HIDDEN_ATTRIBUTE}]`).forEach((element) => element.removeAttribute(HIDDEN_ATTRIBUTE));
}

export function applyFiltering(
  document: Document,
  adapter: SidebarAdapter,
  classifier: MembershipClassifier,
  enabled: boolean,
): FilterResult {
  const scan = adapter.scan(document);
  const counts: Record<Membership, number> = { PROJECT: 0, STANDALONE: 0, UNKNOWN: 0 };
  if (!scan.supported || !scan.recentsRoot) {
    restore(document);
    return { supported: false, reason: scan.reason, counts, evidenceSources: [] };
  }

  classifier.clear();
  for (const observation of scan.observations) classifier.observe(observation);
  const currentRows = new Set(scan.rows.map(({ element }) => element));
  document.querySelectorAll<HTMLElement>(`[${HIDDEN_ATTRIBUTE}]`).forEach((element) => {
    if (!currentRows.has(element)) element.removeAttribute(HIDDEN_ATTRIBUTE);
  });
  const seen = new Set<string>();
  for (const [index, row] of scan.rows.entries()) {
    const identity = row.conversationId ?? `unknown-row-${index}`;
    const classification = row.conversationId ? classifier.classify(row.conversationId) : null;
    const membership = classification?.membership ?? 'UNKNOWN';
    if (!seen.has(identity)) {
      seen.add(identity);
      counts[membership] += 1;
    }
    if (enabled && membership === 'PROJECT') row.element.setAttribute(HIDDEN_ATTRIBUTE, '');
    else row.element.removeAttribute(HIDDEN_ATTRIBUTE);
  }
  return { supported: true, reason: scan.reason, counts, evidenceSources: scan.evidenceSources };
}
