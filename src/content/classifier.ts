import type { Classification, Membership, MembershipEvidence } from '../shared/types';

type EvidenceState = { items: MembershipEvidence[]; invalidated: boolean; reason?: string };

export class MembershipClassifier {
  private readonly evidence = new Map<string, EvidenceState>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly maxAgeMs = 5 * 60_000,
  ) {}

  observe(item: MembershipEvidence): void {
    if (!item.conversationId || !item.reason || !Number.isFinite(item.observedAt)) return;
    const state = this.evidence.get(item.conversationId) ?? { items: [], invalidated: false };
    if (state.invalidated) {
      state.items = [];
      state.invalidated = false;
      state.reason = undefined;
    }
    const previous = state.items.filter((candidate) => candidate.membership !== 'UNKNOWN');
    const conflicts = item.membership !== 'UNKNOWN' && previous.some((candidate) => candidate.membership !== item.membership);
    if (conflicts) {
      state.items = [...previous, item];
    } else {
      state.items = [...state.items.filter((candidate) => candidate.membership === item.membership), item];
    }
    this.evidence.set(item.conversationId, state);
  }

  classify(conversationId: string): Classification {
    const state = this.evidence.get(conversationId);
    if (!state || state.invalidated) {
      return { conversationId, membership: 'UNKNOWN', evidence: [], reason: state?.reason ?? 'No membership evidence' };
    }
    const valid = state.items.filter((item) => this.now() - item.observedAt >= 0 && this.now() - item.observedAt <= this.maxAgeMs);
    const memberships = new Set(valid.map((item) => item.membership).filter((value) => value !== 'UNKNOWN'));
    if (memberships.size !== 1) {
      const reason = memberships.size > 1 ? 'Conflicting membership evidence; fail open' : valid.at(-1)?.reason ?? 'No current affirmative evidence';
      return { conversationId, membership: 'UNKNOWN', evidence: valid, reason };
    }
    const membership = [...memberships][0] as Exclude<Membership, 'UNKNOWN'>;
    return { conversationId, membership, evidence: valid.filter((item) => item.membership === membership), reason: valid.at(-1)?.reason ?? 'Verified evidence' };
  }

  invalidate(conversationId: string, reason: string): void {
    this.evidence.set(conversationId, { items: [], invalidated: true, reason });
  }

  clear(): void {
    this.evidence.clear();
  }
}
