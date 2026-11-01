import { afterEach, describe, expect, it, vi } from 'vitest';
import { SidebarController } from '../../src/content/controller';
import { createFixtureAdapter } from '../../src/content/adapters/fixture';

function fixture(): Document {
  const doc = document.implementation.createHTMLDocument('fixture');
  doc.documentElement.dataset.recentsFixture = 'true';
  doc.body.innerHTML = '<section data-fixture-recents><div data-conversation-row data-fixture-membership="PROJECT"><a href="/c/a">A</a></div></section>';
  return doc;
}

afterEach(() => vi.useRealTimers());

describe('SidebarController', () => {
  it('debounces dynamic updates and applies the current classification', async () => {
    vi.useFakeTimers();
    const doc = fixture();
    const controller = new SidebarController(doc, createFixtureAdapter(), { enabled: true, debounceMs: 20 });
    const callback = vi.fn();
    controller.subscribe(callback);
    controller.start();
    const row = doc.querySelector('[data-conversation-row]')!;
    expect(row.hasAttribute('data-project-recents-hidden')).toBe(true);
    doc.querySelector('[data-fixture-recents]')!.insertAdjacentHTML('beforeend', '<div data-conversation-row data-fixture-membership="STANDALONE"><a href="/c/b">B</a></div>');
    await vi.runAllTimersAsync();
    expect(callback).toHaveBeenCalled();
    expect(doc.querySelector('a[href="/c/b"]')!.parentElement!.hasAttribute('data-project-recents-hidden')).toBe(false);
    controller.stop();
    expect(doc.querySelector('[data-project-recents-hidden]')).toBeNull();
  });

  it('supports immediate disable and manual rescan without duplicate observers', () => {
    vi.useFakeTimers();
    const doc = fixture();
    const controller = new SidebarController(doc, createFixtureAdapter(), { enabled: true, debounceMs: 5 });
    controller.start();
    controller.start();
    controller.setEnabled(false);
    expect(doc.querySelector('[data-project-recents-hidden]')).toBeNull();
    controller.setEnabled(true);
    controller.rescan();
    expect(doc.querySelector('[data-project-recents-hidden]')).not.toBeNull();
    controller.stop();
    controller.rescan();
    expect(doc.querySelector('[data-project-recents-hidden]')).toBeNull();
  });

  it('cleans up after sidebar structure replacement and fails open', async () => {
    vi.useFakeTimers();
    const doc = fixture();
    const controller = new SidebarController(doc, createFixtureAdapter(), { enabled: true, debounceMs: 5 });
    controller.start();
    doc.querySelector('[data-fixture-recents]')!.remove();
    await vi.runAllTimersAsync();
    expect(doc.querySelector('[data-project-recents-hidden]')).toBeNull();
    controller.stop();
  });
});
