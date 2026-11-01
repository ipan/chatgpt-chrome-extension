import { describe, expect, it } from 'vitest';
import { claimInitialization, type InitializationState } from '../../src/content/singleton';

describe('content-script initialization guard', () => {
  it('allows one asynchronous initializer at a time and can be released on pagehide', () => {
    const state: InitializationState = { initializing: false };
    expect(claimInitialization(state)).toBe(true);
    expect(claimInitialization(state)).toBe(false);
    state.initializing = false;
    expect(claimInitialization(state)).toBe(true);
  });
});
