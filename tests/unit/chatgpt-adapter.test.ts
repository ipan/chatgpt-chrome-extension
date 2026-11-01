import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { chatgptAdapter } from '../../src/content/adapters/chatgpt';
import { MembershipClassifier } from '../../src/content/classifier';
import { applyFiltering } from '../../src/content/filter';

function liveFixture(rows: string, expanded = true, extraButtons = ''): Document {
  return new JSDOM(`<!doctype html><html><body>
    <section><div>
      <div><button aria-expanded="${expanded}">Recents</button>${extraButtons}</div>
      <div>${rows}</div>
    </div></section>
  </body></html>`, { url: 'https://chatgpt.com/' }).window.document;
}

const projectRow = '<div role="group"><a href="/g/g-p-project-id/c/project-chat-id">Project</a><button aria-label="Conversation options"></button></div>';
const ordinaryRouteRow = '<div role="group"><a href="/c/uncertain-chat-id">Chat</a><button aria-label="Conversation options"></button></div>';

describe('verified ChatGPT DOM adapter', () => {
  it('finds the unique Recents panel and treats only observed g-p routes as Project evidence', () => {
    const doc = liveFixture(`${projectRow}${ordinaryRouteRow}`);
    const scan = chatgptAdapter.scan(doc);
    expect(scan.supported).toBe(true);
    expect(scan.rows.map((row) => row.conversationId)).toEqual(['/c/project-chat-id', '/c/uncertain-chat-id']);
    expect(scan.observations.map(({ membership }) => membership)).toEqual(['PROJECT', 'UNKNOWN']);
    expect(scan.observations[0].source).toBe('chatgpt-project-route');
  });

  it('hides observed Project routes while keeping ordinary chat routes visible', () => {
    const doc = liveFixture(`${projectRow}${ordinaryRouteRow}`);
    const result = applyFiltering(doc, chatgptAdapter, new MembershipClassifier(), true);
    expect(result.counts).toEqual({ PROJECT: 1, STANDALONE: 0, UNKNOWN: 1 });
    expect(doc.querySelector('a[href^="/g/"]')?.closest('[role="group"]')?.hasAttribute('data-project-recents-hidden')).toBe(true);
    expect(doc.querySelector('a[href^="/c/"]')?.closest('[role="group"]')?.hasAttribute('data-project-recents-hidden')).toBe(false);
  });

  it('hides the single-conversation listitem wrapper and restores it when disabled', () => {
    const doc = liveFixture(`<div role="listitem" class="after:block after:h-px">${projectRow}</div>
      <div role="listitem">${ordinaryRouteRow}</div>`);
    const adapter = chatgptAdapter;
    const classifier = new MembershipClassifier();
    applyFiltering(doc, adapter, classifier, true);
    const project = doc.querySelector('[role="listitem"]')!;
    const ordinary = project.nextElementSibling!;
    expect(project.hasAttribute('data-project-recents-hidden')).toBe(true);
    expect(ordinary.hasAttribute('data-project-recents-hidden')).toBe(false);
    applyFiltering(doc, adapter, classifier, false);
    expect(project.hasAttribute('data-project-recents-hidden')).toBe(false);
    expect(project.querySelector('a')).not.toBeNull();
  });

  it('does not hide a multi-conversation listitem ancestor or the Recents root', () => {
    const doc = liveFixture(`<div role="listitem">${projectRow}${ordinaryRouteRow}</div>`);
    applyFiltering(doc, chatgptAdapter, new MembershipClassifier(), true);
    const wrapper = doc.querySelector('[role="listitem"]')!;
    expect(wrapper.hasAttribute('data-project-recents-hidden')).toBe(false);
    expect(wrapper.querySelector('a[href^="/c/"]')!.closest('[role="group"]')!.hasAttribute('data-project-recents-hidden')).toBe(false);
    expect(wrapper.querySelector('a[href^="/g/"]')!.closest('[role="group"]')!.hasAttribute('data-project-recents-hidden')).toBe(true);

    const rootDoc = liveFixture(projectRow);
    const root = chatgptAdapter.scan(rootDoc).recentsRoot!;
    root.setAttribute('role', 'listitem');
    applyFiltering(rootDoc, chatgptAdapter, new MembershipClassifier(), true);
    expect(root.hasAttribute('data-project-recents-hidden')).toBe(false);
    expect(root.querySelector('[role="group"]')!.hasAttribute('data-project-recents-hidden')).toBe(true);
  });

  it('fails open when Recents is collapsed', () => {
    const doc = liveFixture(projectRow, false);
    const scan = chatgptAdapter.scan(doc);
    expect(scan.supported).toBe(false);
    expect(scan.rows).toHaveLength(0);
  });

  it('fails open when section boundaries are ambiguous or link routes change', () => {
    const ambiguous = liveFixture(projectRow, true, '<button>Recents</button>');
    expect(chatgptAdapter.scan(ambiguous).supported).toBe(false);
    const changedRoute = liveFixture('<div role="group"><a href="/conversation/changed">Changed</a></div>');
    expect(chatgptAdapter.scan(changedRoute).supported).toBe(false);
  });

  it('keeps non-project g routes unknown rather than claiming Project membership', () => {
    const doc = liveFixture('<div role="group"><a href="/g/custom-gpt-id/c/chat">Other g route</a></div>');
    const scan = chatgptAdapter.scan(doc);
    expect(scan.supported).toBe(true);
    expect(scan.observations.map((observation) => observation.membership)).toEqual(['UNKNOWN']);
  });

  it('fails open when a Recents link leaves the observed ChatGPT origin', () => {
    const doc = liveFixture('<div role="group"><a href="https://outside.example/g/g-p-project-id/c/chat">External</a></div>');
    const scan = chatgptAdapter.scan(doc);
    expect(scan.supported).toBe(false);
    expect(scan.observations).toHaveLength(0);
  });
});
