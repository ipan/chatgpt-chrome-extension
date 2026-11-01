import type { ContentResponse } from '../shared/messages';
import type { Membership } from '../shared/types';

export interface PopupStatusElements {
  counts: Record<Membership, HTMLElement>;
  supportStatus: HTMLElement;
  sources: HTMLElement;
}

export function renderStatus(elements: PopupStatusElements, response: ContentResponse): void {
  const { counts, supportStatus, sources } = elements;
  const status = response.status;
  if (!response.ok || !status) {
    supportStatus.textContent = response.error ?? 'Status unavailable.';
    sources.textContent = 'Evidence: unavailable';
    for (const count of Object.values(counts)) count.textContent = '—';
    return;
  }
  if (!status.supported) {
    supportStatus.textContent = `Filtering unavailable: ${status.reason}`;
    sources.textContent = 'Evidence: none';
    for (const count of Object.values(counts)) count.textContent = '—';
    return;
  }
  counts.PROJECT.textContent = String(status.counts.PROJECT);
  counts.STANDALONE.textContent = String(status.counts.STANDALONE);
  counts.UNKNOWN.textContent = String(status.counts.UNKNOWN);
  supportStatus.textContent = 'Sidebar structure supported';
  sources.textContent = `Evidence: ${status.evidenceSources.length ? status.evidenceSources.join(', ') : 'none'}`;
}
