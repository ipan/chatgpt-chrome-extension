import { MembershipClassifier } from './classifier';
import { applyFiltering, HIDDEN_ATTRIBUTE, type FilterResult } from './filter';
import type { SidebarAdapter } from './adapters/types';

export interface ControllerOptions {
  enabled: boolean;
  debounceMs?: number;
}

export class SidebarController {
  private readonly classifier = new MembershipClassifier();
  private readonly listeners = new Set<(result: FilterResult) => void>();
  private observer?: MutationObserver;
  private timer?: ReturnType<typeof setTimeout>;
  private started = false;
  private enabled: boolean;
  private lastResult: FilterResult = {
    supported: false,
    reason: 'Not scanned yet',
    counts: { PROJECT: 0, STANDALONE: 0, UNKNOWN: 0 },
    evidenceSources: [],
  };

  constructor(
    private readonly document: Document,
    private readonly adapter: SidebarAdapter,
    options: ControllerOptions,
  ) {
    this.enabled = options.enabled;
    this.debounceMs = Math.max(0, options.debounceMs ?? 80);
  }

  private readonly debounceMs: number;

  start(): void {
    if (this.started) return;
    this.started = true;
    this.observer = new MutationObserver(() => this.scheduleRescan());
    this.observer.observe(this.document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['href', 'aria-expanded', 'data-fixture-membership', 'data-fixture-projects', 'data-recents-fixture'],
    });
    this.rescan();
  }

  stop(): void {
    this.started = false;
    this.observer?.disconnect();
    this.observer = undefined;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.document.querySelectorAll(`[${HIDDEN_ATTRIBUTE}]`).forEach((element) => element.removeAttribute(HIDDEN_ATTRIBUTE));
    this.classifier.clear();
    this.listeners.clear();
  }

  subscribe(listener: (result: FilterResult) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.document.querySelectorAll(`[${HIDDEN_ATTRIBUTE}]`).forEach((element) => element.removeAttribute(HIDDEN_ATTRIBUTE));
    }
    this.rescan();
  }

  rescan(): FilterResult {
    if (!this.started) {
      this.document.querySelectorAll(`[${HIDDEN_ATTRIBUTE}]`).forEach((element) => element.removeAttribute(HIDDEN_ATTRIBUTE));
      return this.lastResult;
    }
    this.lastResult = applyFiltering(this.document, this.adapter, this.classifier, this.enabled);
    for (const listener of this.listeners) listener(this.lastResult);
    return this.lastResult;
  }

  private scheduleRescan(): void {
    if (!this.started) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.rescan();
    }, this.debounceMs);
  }
}
