import { describe, expect, it } from 'vitest';
import { renderStatus, type PopupStatusElements } from '../../src/popup/view';
import type { ContentResponse } from '../../src/shared/messages';

function elements(): PopupStatusElements {
  const doc = document.implementation.createHTMLDocument();
  doc.body.innerHTML = '<span id="p"></span><span id="s"></span><span id="u"></span><span id="status"></span><span id="sources"></span>';
  return {
    counts: {
      PROJECT: doc.querySelector('#p')!,
      STANDALONE: doc.querySelector('#s')!,
      UNKNOWN: doc.querySelector('#u')!,
    },
    supportStatus: doc.querySelector('#status')!,
    sources: doc.querySelector('#sources')!,
  };
}

const supported: ContentResponse = {
  ok: true,
  status: {
    supported: true,
    reason: 'Fixture only',
    counts: { PROJECT: 2, STANDALONE: 3, UNKNOWN: 1 },
    evidenceSources: ['synthetic fixture annotation'],
  },
};

describe('popup status rendering', () => {
  it('shows verified membership counts and evidence source', () => {
    const view = elements();
    renderStatus(view, supported);
    expect(view.counts.PROJECT.textContent).toBe('2');
    expect(view.counts.STANDALONE.textContent).toBe('3');
    expect(view.counts.UNKNOWN.textContent).toBe('1');
    expect(view.sources.textContent).toContain('synthetic fixture annotation');
  });

  it('does not report zero counts when the sidebar is unsupported', () => {
    const view = elements();
    renderStatus(view, { ok: true, status: { ...supported.status!, supported: false, reason: 'Live selectors unverified', counts: { PROJECT: 0, STANDALONE: 0, UNKNOWN: 0 }, evidenceSources: [] } });
    expect(view.counts.PROJECT.textContent).toBe('—');
    expect(view.counts.STANDALONE.textContent).toBe('—');
    expect(view.counts.UNKNOWN.textContent).toBe('—');
    expect(view.supportStatus.textContent).toContain('Live selectors unverified');
  });

  it('shows explicit unavailable state instead of success-shaped zeros', () => {
    const view = elements();
    renderStatus(view, { ok: false, error: 'No content script' });
    expect(view.counts.PROJECT.textContent).toBe('—');
    expect(view.supportStatus.textContent).toContain('No content script');
  });
});
