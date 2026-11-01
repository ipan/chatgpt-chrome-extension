import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ContentRequest, ContentResponse } from '../../src/shared/messages';
import type { Preferences } from '../../src/shared/preferences';

type RuntimeListener = (message: ContentRequest, sender: chrome.runtime.MessageSender, sendResponse: (response: ContentResponse) => void) => boolean;
type StorageListener = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => void;

function transition(type: 'pagehide' | 'pageshow', persisted: boolean): PageTransitionEvent {
  const event = new Event(type) as PageTransitionEvent;
  Object.defineProperty(event, 'persisted', { value: persisted });
  return event;
}

afterEach(() => {
  window.dispatchEvent(transition('pagehide', true));
  delete (globalThis as typeof globalThis & { __projectRecentsState?: unknown }).__projectRecentsState;
  document.documentElement.removeAttribute('data-recents-fixture');
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('BFCache content-script recovery', () => {
  it('restarts observers and listeners on persisted pageshow using current preferences', async () => {
    let preferences: Preferences = { enabled: true, diagnosticLogging: false };
    const runtimeListeners = new Set<RuntimeListener>();
    const storageListeners = new Set<StorageListener>();
    const chromeMock = {
      runtime: {
        onMessage: {
          addListener: (listener: RuntimeListener) => runtimeListeners.add(listener),
          removeListener: (listener: RuntimeListener) => runtimeListeners.delete(listener),
        },
      },
      storage: {
        local: {
          get: async () => ({ ...preferences }),
          set: async (values: Partial<Preferences>) => { preferences = { ...preferences, ...values }; },
        },
        onChanged: {
          addListener: (listener: StorageListener) => storageListeners.add(listener),
          removeListener: (listener: StorageListener) => storageListeners.delete(listener),
        },
      },
    } as unknown as typeof chrome;
    vi.stubGlobal('chrome', chromeMock);
    document.documentElement.dataset.recentsFixture = 'true';
    document.body.innerHTML = '<section data-fixture-recents><div data-conversation-row data-fixture-membership="PROJECT"><a href="/c/project">Project</a></div></section>';

    // Dynamic import runs module initialization only after the Chrome API stub is installed.
    await import('../../src/content/index');
    const projectRow = document.querySelector('[data-conversation-row]')!;
    await vi.waitFor(() => expect(projectRow.hasAttribute('data-project-recents-hidden')).toBe(true));
    expect(runtimeListeners.size).toBe(1);
    window.dispatchEvent(transition('pageshow', false));
    expect(runtimeListeners.size).toBe(1);

    window.dispatchEvent(transition('pagehide', true));
    expect(projectRow.hasAttribute('data-project-recents-hidden')).toBe(false);
    expect(runtimeListeners.size).toBe(0);
    expect(storageListeners.size).toBe(0);

    preferences = { enabled: false, diagnosticLogging: false };
    window.dispatchEvent(transition('pageshow', true));
    await vi.waitFor(() => expect(runtimeListeners.size).toBe(1));
    expect(storageListeners.size).toBe(1);
    expect(projectRow.hasAttribute('data-project-recents-hidden')).toBe(false);

    preferences = { enabled: true, diagnosticLogging: false };
    for (const listener of storageListeners) listener({ enabled: { newValue: true } }, 'local');
    await vi.waitFor(() => expect(projectRow.hasAttribute('data-project-recents-hidden')).toBe(true));

    const responses: ContentResponse[] = [];
    for (const listener of runtimeListeners) listener({ type: 'GET_STATUS' }, {} as chrome.runtime.MessageSender, (response) => responses.push(response));
    expect(responses[0]?.status?.counts.PROJECT).toBe(1);
  });
});
