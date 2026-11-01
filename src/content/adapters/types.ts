import type { MembershipEvidence } from '../../shared/types';

export interface ConversationRow {
  element: HTMLElement;
  conversationId: string | null;
}

export interface SidebarScan {
  supported: boolean;
  reason: string;
  recentsRoot?: HTMLElement;
  rows: ConversationRow[];
  observations: MembershipEvidence[];
  evidenceSources: string[];
}

export interface SidebarAdapter {
  scan(document: Document): SidebarScan;
}
