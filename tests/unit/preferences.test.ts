import { describe, expect, it } from 'vitest';
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences, type PreferenceStorage } from '../../src/shared/preferences';

class LocalStorage implements PreferenceStorage {
  values: Record<string, unknown> = {};
  async get(keys: string[]): Promise<Record<string, unknown>> {
    return Object.fromEntries(keys.filter((key) => key in this.values).map((key) => [key, this.values[key]]));
  }
  async set(values: Record<string, unknown>): Promise<void> {
    Object.assign(this.values, values);
  }
}

describe('local preferences', () => {
  it('uses safe defaults when no extension preferences exist', async () => {
    expect(await loadPreferences(new LocalStorage())).toEqual(DEFAULT_PREFERENCES);
  });

  it('persists valid local preferences and ignores malformed values', async () => {
    const storage = new LocalStorage();
    await savePreferences(storage, { enabled: false, diagnosticLogging: true });
    expect(await loadPreferences(storage)).toEqual({ enabled: false, diagnosticLogging: true });
    storage.values.enabled = 'false';
    expect(await loadPreferences(storage)).toEqual({ enabled: true, diagnosticLogging: true });
  });
});
