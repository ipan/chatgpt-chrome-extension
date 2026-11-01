import { chatgptAdapter } from './adapters/chatgpt';
import { createFixtureAdapter } from './adapters/fixture';
import { SidebarController } from './controller';
import type { FilterResult } from './filter';
import { claimInitialization, type InitializationState } from './singleton';
import { DEFAULT_PREFERENCES, loadPreferences, type PreferenceStorage } from '../shared/preferences';
import type { ContentRequest, ContentResponse, ContentStatus } from '../shared/messages';

interface ContentInstance {
  controller: SidebarController;
  onMessage: (message: ContentRequest, sender: chrome.runtime.MessageSender, sendResponse: (response: ContentResponse) => void) => boolean;
  onStorage: (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => void;
  onPageHide: () => void;
}

interface ContentGlobalState extends InitializationState {
  instance?: ContentInstance;
}

const globals = globalThis as typeof globalThis & { __projectRecentsState?: ContentGlobalState };

function ensureInitialized(): void {
  const state = globals.__projectRecentsState ??= { initializing: false };
  if (!state.instance && claimInitialization(state)) {
    void initialize(state).catch(() => { state.initializing = false; });
  }
}

window.addEventListener('pageshow', (event) => {
  if (event.persisted) ensureInitialized();
});

ensureInitialized();

async function initialize(state: ContentGlobalState): Promise<void> {
  const storage: PreferenceStorage = {
    get: (keys) => chrome.storage.local.get(keys),
    set: (values) => chrome.storage.local.set(values),
  };
  let preferences = await loadPreferences(storage).catch(() => ({ ...DEFAULT_PREFERENCES }));
  const adapter = document.documentElement.dataset.recentsFixture === 'true' ? createFixtureAdapter() : chatgptAdapter;
  const controller = new SidebarController(document, adapter, { enabled: preferences.enabled });
  let status: ContentStatus = {
    supported: false,
    reason: 'Sidebar has not been scanned',
    counts: { PROJECT: 0, STANDALONE: 0, UNKNOWN: 0 },
    evidenceSources: [],
  };
  const publish = (result: FilterResult) => {
    status = { supported: result.supported, reason: result.reason, counts: result.counts, evidenceSources: result.evidenceSources };
    if (preferences.diagnosticLogging) {
      console.debug('[project-aware-recents]', {
        supported: status.supported,
        counts: status.counts,
        evidenceSources: status.evidenceSources,
      });
    }
  };
  controller.subscribe(publish);
  controller.start();

  const onMessage = (message: ContentRequest, _sender: chrome.runtime.MessageSender, sendResponse: (response: ContentResponse) => void) => {
    if (message?.type === 'RESCAN') publish(controller.rescan());
    if (message?.type === 'GET_STATUS' || message?.type === 'RESCAN') sendResponse({ ok: true, status });
    return true;
  };
  const onStorage = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
    if (areaName !== 'local') return;
    if (typeof changes.enabled?.newValue === 'boolean') preferences = { ...preferences, enabled: changes.enabled.newValue };
    if (typeof changes.diagnosticLogging?.newValue === 'boolean') preferences = { ...preferences, diagnosticLogging: changes.diagnosticLogging.newValue };
    controller.setEnabled(preferences.enabled);
  };
  const onPageHide = () => {
    chrome.runtime.onMessage.removeListener(onMessage);
    chrome.storage.onChanged.removeListener(onStorage);
    controller.stop();
    delete state.instance;
    state.initializing = false;
    delete globals.__projectRecentsState;
  };
  state.instance = { controller, onMessage, onStorage, onPageHide };
  chrome.runtime.onMessage.addListener(onMessage);
  chrome.storage.onChanged.addListener(onStorage);
  window.addEventListener('pagehide', onPageHide, { once: true });
}
