export interface Preferences {
  enabled: boolean;
  diagnosticLogging: boolean;
}

export interface PreferenceStorage {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(values: Record<string, unknown>): Promise<void>;
}

export const DEFAULT_PREFERENCES: Readonly<Preferences> = Object.freeze({
  enabled: true,
  diagnosticLogging: false,
});

export async function loadPreferences(storage: PreferenceStorage): Promise<Preferences> {
  const stored = await storage.get(['enabled', 'diagnosticLogging']);
  return {
    enabled: typeof stored.enabled === 'boolean' ? stored.enabled : DEFAULT_PREFERENCES.enabled,
    diagnosticLogging: typeof stored.diagnosticLogging === 'boolean'
      ? stored.diagnosticLogging
      : DEFAULT_PREFERENCES.diagnosticLogging,
  };
}

export async function savePreferences(storage: PreferenceStorage, preferences: Preferences): Promise<void> {
  await storage.set({
    enabled: preferences.enabled,
    diagnosticLogging: preferences.diagnosticLogging,
  });
}
