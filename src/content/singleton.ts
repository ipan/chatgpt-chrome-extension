export interface InitializationState {
  initializing: boolean;
}

export function claimInitialization(state: InitializationState): boolean {
  if (state.initializing) return false;
  state.initializing = true;
  return true;
}
