import { DEFAULT_PREFERENCES } from './shared/preferences';

chrome.runtime.onInstalled.addListener(() => {
  void chrome.storage.local.get(['enabled', 'diagnosticLogging']).then((stored) => {
    const defaults: Record<string, boolean> = {};
    if (typeof stored.enabled !== 'boolean') defaults.enabled = DEFAULT_PREFERENCES.enabled;
    if (typeof stored.diagnosticLogging !== 'boolean') defaults.diagnosticLogging = DEFAULT_PREFERENCES.diagnosticLogging;
    if (Object.keys(defaults).length) return chrome.storage.local.set(defaults);
    return undefined;
  });
});
