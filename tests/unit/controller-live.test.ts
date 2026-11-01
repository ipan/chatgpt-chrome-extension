import { JSDOM } from 'jsdom';
import { describe, expect, it, vi } from 'vitest';
import { chatgptAdapter } from '../../src/content/adapters/chatgpt';
import { SidebarController } from '../../src/content/controller';

function liveDocument(): Document {
  return new JSDOM(`<!doctype html><html><body><section><div>
    <div><button aria-expanded="true">Recents</button></div>
    <div><div role="group"><a href="/g/g-p-project/c/chat">Project</a></div></div>
  </div></section></body></html>`, { url: 'https://chatgpt.com/' }).window.document;
}

describe('live Recents section changes', () => {
  it('restores a hidden row when the observed Recents section collapses', async () => {
    const doc = liveDocument();
    const controller = new SidebarController(doc, chatgptAdapter, { enabled: true, debounceMs: 5 });
    let supported: boolean | undefined;
    controller.subscribe((result) => { supported = result.supported; });
    controller.start();
    const row = doc.querySelector('[role="group"]')!;
    expect(row.hasAttribute('data-project-recents-hidden')).toBe(true);

    doc.querySelector('button')!.setAttribute('aria-expanded', 'false');
    await vi.waitFor(() => expect(supported).toBe(false));
    expect(row.hasAttribute('data-project-recents-hidden')).toBe(false);
    controller.stop();
  });
});
