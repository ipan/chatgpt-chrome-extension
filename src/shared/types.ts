export type Membership = 'PROJECT' | 'STANDALONE' | 'UNKNOWN';

export type EvidenceSource =
  | 'project-list'
  | 'explicit-standalone'
  | 'fixture'
  | 'chatgpt-project-route'
  | 'chatgpt-conversation-route'
  | 'unsupported';

export interface MembershipEvidence {
  conversationId: string;
  membership: Membership;
  source: EvidenceSource;
  pageUrl: string;
  observedAt: number;
  reason: string;
}

export interface Classification {
  conversationId: string;
  membership: Membership;
  evidence: readonly MembershipEvidence[];
  reason: string;
}
