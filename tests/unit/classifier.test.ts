import { describe, expect, it } from 'vitest';
import { MembershipClassifier } from '../../src/content/classifier';
import type { MembershipEvidence } from '../../src/shared/types';

const evidence = (membership: MembershipEvidence['membership'], observedAt = 1): MembershipEvidence => ({
  conversationId: '/c/abc',
  membership,
  source: membership === 'PROJECT' ? 'project-list' : membership === 'STANDALONE' ? 'explicit-standalone' : 'unsupported',
  pageUrl: 'https://chatgpt.com/',
  observedAt,
  reason: `Observed ${membership}`,
});

describe('MembershipClassifier', () => {
  it('classifies explicit Project membership from affirmative evidence', () => {
    const classifier = new MembershipClassifier(() => 10_000);
    classifier.observe(evidence('PROJECT'));
    expect(classifier.classify('/c/abc').membership).toBe('PROJECT');
  });

  it('classifies standalone only from explicit absence evidence, not missing Project visibility', () => {
    const classifier = new MembershipClassifier(() => 10_000);
    expect(classifier.classify('/c/abc').membership).toBe('UNKNOWN');
    classifier.observe(evidence('STANDALONE'));
    expect(classifier.classify('/c/abc').membership).toBe('STANDALONE');
  });

  it('keeps unsupported, collapsed, and lazy-unseen conversations unknown', () => {
    const classifier = new MembershipClassifier(() => 10_000);
    classifier.observe(evidence('UNKNOWN'));
    expect(classifier.classify('/c/abc').membership).toBe('UNKNOWN');
    expect(classifier.classify('/c/not-loaded').membership).toBe('UNKNOWN');
  });

  it('fails open when evidence conflicts', () => {
    const classifier = new MembershipClassifier(() => 10_000);
    classifier.observe(evidence('PROJECT'));
    classifier.observe(evidence('STANDALONE', 2));
    expect(classifier.classify('/c/abc').membership).toBe('UNKNOWN');
  });

  it('invalidates previous membership evidence when a row is recycled or moved', () => {
    const classifier = new MembershipClassifier(() => 10_000);
    classifier.observe(evidence('PROJECT'));
    classifier.invalidate('/c/abc', 'conversation identity was invalidated');
    expect(classifier.classify('/c/abc').membership).toBe('UNKNOWN');
  });

  it('expires stale evidence rather than preserving old hiding decisions', () => {
    const classifier = new MembershipClassifier(() => 10_000, 100);
    classifier.observe(evidence('PROJECT', 1));
    expect(classifier.classify('/c/abc').membership).toBe('UNKNOWN');
  });

  it('keeps evidence attached to canonical conversation identity, never title', () => {
    const classifier = new MembershipClassifier(() => 10_000);
    classifier.observe(evidence('PROJECT'));
    expect(classifier.classify('/c/other').membership).toBe('UNKNOWN');
  });
});
