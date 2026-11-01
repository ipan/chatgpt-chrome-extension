import { describe, expect, it } from 'vitest';
import { MembershipClassifier } from '../../src/content/classifier';
import { createFixtureAdapter } from '../../src/content/adapters/fixture';
import { applyFiltering } from '../../src/content/filter';

function fixture(body: string): Document {
  const doc = document.implementation.createHTMLDocument('fixture');
  doc.documentElement.dataset.recentsFixture = 'true';
  doc.body.innerHTML = body;
  return doc;
}

function row(doc: Document, id: string): HTMLElement {
  return doc.querySelector<HTMLElement>(`[data-conversation-row] a[href="/c/${id}"]`)!.parentElement!;
}

describe('reversible Recents filtering', () => {
  it('hides verified Project rows only inside general Recents', () => {
    const doc = fixture(`<main><section data-fixture-recents>
      <div data-conversation-row data-fixture-membership="PROJECT"><a href="/c/project">Project row</a></div>
      <div data-conversation-row data-fixture-membership="STANDALONE"><a href="/c/standalone">Standalone row</a></div>
      <div data-conversation-row><a href="/c/unknown">Unknown row</a></div>
    </section><section data-fixture-projects><div data-conversation-row><a href="/c/project">Project list row</a></div></section></main>`);
    const result = applyFiltering(doc, createFixtureAdapter(), new MembershipClassifier(), true);
    expect(result.counts).toEqual({ PROJECT: 1, STANDALONE: 1, UNKNOWN: 1 });
    expect(row(doc, 'project').hasAttribute('data-project-recents-hidden')).toBe(true);
    expect(row(doc, 'standalone').hasAttribute('data-project-recents-hidden')).toBe(false);
    expect(row(doc, 'unknown').hasAttribute('data-project-recents-hidden')).toBe(false);
    expect(doc.querySelector('[data-fixture-projects] [data-project-recents-hidden]')).toBeNull();
  });

  it('removes the hide marker when a Project row moves outside Recents', () => {
    const doc = fixture(`<section data-fixture-recents>
      <div data-conversation-row data-fixture-membership="PROJECT"><a href="/c/moving">Moving row</a></div>
      <div data-conversation-row data-fixture-membership="STANDALONE"><a href="/c/remaining">Still Recent</a></div>
    </section><section data-fixture-projects></section>`);
    const classifier = new MembershipClassifier();
    const adapter = createFixtureAdapter();
    const moving = row(doc, 'moving');
    applyFiltering(doc, adapter, classifier, true);
    expect(moving.hasAttribute('data-project-recents-hidden')).toBe(true);

    doc.querySelector('[data-fixture-projects]')!.append(moving);
    const result = applyFiltering(doc, adapter, classifier, true);
    expect(result.supported).toBe(true);
    expect(moving.hasAttribute('data-project-recents-hidden')).toBe(false);
  });

  it('rejects external conversation links as stable ChatGPT identities', () => {
    const doc = fixture(`<section data-fixture-recents><div data-conversation-row data-fixture-membership="PROJECT"><a href="https://outside.example/c/shared">External</a></div></section>`);
    const result = applyFiltering(doc, createFixtureAdapter(), new MembershipClassifier(), true);
    expect(result.counts).toEqual({ PROJECT: 0, STANDALONE: 0, UNKNOWN: 1 });
    expect(doc.querySelector('[data-project-recents-hidden]')).toBeNull();
  });

  it('updates every duplicate row while counting its identity once', () => {
    const doc = fixture(`<section data-fixture-recents>
      <div data-conversation-row data-fixture-membership="STANDALONE"><a href="/c/shared">First</a></div>
      <div data-conversation-row data-fixture-membership="STANDALONE" data-project-recents-hidden><a href="/c/shared">Duplicate</a></div>
    </section>`);
    const result = applyFiltering(doc, createFixtureAdapter(), new MembershipClassifier(), true);
    expect(result.counts).toEqual({ PROJECT: 0, STANDALONE: 1, UNKNOWN: 0 });
    expect(doc.querySelectorAll('[data-project-recents-hidden]')).toHaveLength(0);
  });

  it('restores native visibility immediately when filtering is disabled', () => {
    const doc = fixture(`<section data-fixture-recents><div data-conversation-row data-fixture-membership="PROJECT"><a href="/c/a">A</a></div></section>`);
    const classifier = new MembershipClassifier();
    const adapter = createFixtureAdapter();
    applyFiltering(doc, adapter, classifier, true);
    applyFiltering(doc, adapter, classifier, false);
    expect(row(doc, 'a').hasAttribute('data-project-recents-hidden')).toBe(false);
  });

  it('fails open on unsupported sidebar structure and clears previous markers', () => {
    const doc = fixture(`<section data-fixture-recents><div data-conversation-row data-fixture-membership="PROJECT"><a href="/c/a">A</a></div></section>`);
    const classifier = new MembershipClassifier();
    const adapter = createFixtureAdapter();
    applyFiltering(doc, adapter, classifier, true);
    doc.documentElement.dataset.recentsFixture = 'false';
    const result = applyFiltering(doc, adapter, classifier, true);
    expect(result.supported).toBe(false);
    expect(doc.querySelector('[data-project-recents-hidden]')).toBeNull();
  });

  it('updates inserted rows and fails open for recycled row identities', () => {
    const doc = fixture(`<section data-fixture-recents><div data-conversation-row data-fixture-membership="PROJECT"><a href="/c/a">A</a></div></section>`);
    const classifier = new MembershipClassifier();
    const adapter = createFixtureAdapter();
    applyFiltering(doc, adapter, classifier, true);
    const inserted = doc.createElement('div');
    inserted.dataset.conversationRow = '';
    inserted.dataset.fixtureMembership = 'STANDALONE';
    inserted.innerHTML = '<a href="/c/b">B</a>';
    doc.querySelector('[data-fixture-recents]')!.append(inserted);
    const result = applyFiltering(doc, adapter, classifier, true);
    expect(inserted.hasAttribute('data-project-recents-hidden')).toBe(false);
    expect(result.counts).toEqual({ PROJECT: 1, STANDALONE: 1, UNKNOWN: 0 });
    const reused = row(doc, 'a');
    reused.querySelector('a')!.setAttribute('href', '/c/reused');
    reused.removeAttribute('data-fixture-membership');
    applyFiltering(doc, adapter, classifier, true);
    expect(reused.hasAttribute('data-project-recents-hidden')).toBe(false);
  });

  it('returns unknown for collapsed or lazy-unseen Project conversations', () => {
    const doc = fixture(`<section data-fixture-recents><div data-conversation-row><a href="/c/lazy">Lazy</a></div></section><section data-fixture-projects hidden></section>`);
    const result = applyFiltering(doc, createFixtureAdapter(), new MembershipClassifier(), true);
    expect(result.counts.UNKNOWN).toBe(1);
    expect(row(doc, 'lazy').hasAttribute('data-project-recents-hidden')).toBe(false);
  });
});
