import './style.css';
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences, type PreferenceStorage, type Preferences } from '../shared/preferences';
import type { ContentRequest, ContentResponse } from '../shared/messages';
import { renderStatus } from './view';

const storage: PreferenceStorage = {
  get: (keys) => chrome.storage.local.get(keys),
  set: (values) => chrome.storage.local.set(values),
};
const enabled = document.querySelector<HTMLInputElement>('#enabled')!;
const diagnostics = document.querySelector<HTMLInputElement>('#diagnostics')!;
const rescan = document.querySelector<HTMLButtonElement>('#rescan')!;

let preferences: Preferences = { ...DEFAULT_PREFERENCES };
let activeTabId: number | undefined;

async function currentTabId(): Promise<number | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id;
}

async function requestStatus(type: ContentRequest['type']): Promise<ContentResponse> {
  activeTabId = await currentTabId().catch(() => undefined);
  if (activeTabId === undefined) return { ok: false, error: 'No active browser tab is available.' };
  try {
    return await chrome.tabs.sendMessage(activeTabId, { type } satisfies ContentRequest);
  } catch {
    return { ok: false, error: 'The current tab is unavailable or the extension content script is not running.' };
  }
}

async function updatePreferences(): Promise<void> {
  preferences = { enabled: enabled.checked, diagnosticLogging: diagnostics.checked };
  await savePreferences(storage, preferences);
}

async function refresh(type: ContentRequest['type'] = 'GET_STATUS'): Promise<void> {
  renderStatus({
    counts: {
      PROJECT: document.querySelector<HTMLElement>('#project-count')!,
      STANDALONE: document.querySelector<HTMLElement>('#standalone-count')!,
      UNKNOWN: document.querySelector<HTMLElement>('#unknown-count')!,
    },
    supportStatus: document.querySelector<HTMLElement>('#support-status')!,
    sources: document.querySelector<HTMLElement>('#evidence-sources')!,
  }, await requestStatus(type));
}

void loadPreferences(storage).then((loaded) => {
  preferences = loaded;
  enabled.checked = loaded.enabled;
  diagnostics.checked = loaded.diagnosticLogging;
}).catch(() => {
  enabled.checked = DEFAULT_PREFERENCES.enabled;
  diagnostics.checked = DEFAULT_PREFERENCES.diagnosticLogging;
}).finally(() => refresh());

enabled.addEventListener('change', () => void updatePreferences());
diagnostics.addEventListener('change', () => void updatePreferences());
rescan.addEventListener('click', () => void refresh('RESCAN'));
