import type { Membership } from './types';

export type ContentRequest = { type: 'GET_STATUS' } | { type: 'RESCAN' };

export interface ContentStatus {
  supported: boolean;
  reason: string;
  counts: Record<Membership, number>;
  evidenceSources: string[];
}

export interface ContentResponse {
  ok: boolean;
  status?: ContentStatus;
  error?: string;
}
