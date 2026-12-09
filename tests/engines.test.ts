import { describe, expect, it } from 'vitest';
import { DEMO_CONFLUENCE_DOCS, DEMO_DECISIONS, DEMO_ISSUES } from '../src/data/demoWorkspace.js';
import { computeDeliveryConfidence } from '../src/services/confidenceEngine.js';
import {
  detectDecisionConflicts,
  detectProposedChangeConflicts,
  matchDecisionsForIssue,
} from '../src/services/decisionEngine.js';
import { analyzeDependencies } from '../src/services/dependencyEngine.js';
import { analyzeEngineeringRisks } from '../src/services/riskEngine.js';
import type { JiraIssueSummary } from '../src/types/domain.js';

describe('intelligence engines', () => {
  it('matches related decisions and detects opposing decision conflicts', () => {
    const issue101 = DEMO_ISSUES.find((i) => i.key === 'SHIP-101')!;
    const matched = matchDecisionsForIssue(issue101, DEMO_DECISIONS, DEMO_CONFLUENCE_DOCS);
    expect(matched.some((d) => d.id === 'DEC-002')).toBe(true);

    const conflicts = detectDecisionConflicts(DEMO_DECISIONS);
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].decisionA.id).toBe('DEC-002');
    expect(conflicts[0].decisionB?.id).toBe('DEC-004');
    // Superseded DEC-005 should not participate in active conflict pairs
    expect(conflicts.some((c) => c.decisionA.id === 'DEC-005' || c.decisionB?.id === 'DEC-005')).toBe(false);
  });

  it('detects conflicts against a proposed implementation change', () => {
    const conflicts = detectProposedChangeConflicts(
      'Introduce a centralized stateful Redis session store lookup on Edge Gateway',
      DEMO_DECISIONS
    );
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflicts[0].decisionA.id).toBe('DEC-002');
    expect(conflicts[0].severity).toBe('critical');
  });

  it('analyzes upstream blockers, downstream dependents, and dependency cycles', () => {
    const analysis = analyzeDependencies('SHIP-101', DEMO_ISSUES);
    expect(analysis.upstreamBlockers.map((n) => n.key)).toContain('SHIP-104');
    expect(analysis.downstreamDependents.map((n) => n.key)).toEqual(
      expect.arrayContaining(['SHIP-102', 'SHIP-106'])
    );
    expect(analysis.cycles).toHaveLength(0);

    // Verify cycle detection on synthetic circular links
    const cyclicIssues: JiraIssueSummary[] = [
      {
        ...DEMO_ISSUES[0],
        key: 'CYC-1',
        links: [
          {
            id: 'c1',
            type: 'blocks',
            direction: 'outward',
            targetKey: 'CYC-2',
            targetSummary: 'Second',
            targetStatus: 'To Do',
          },
        ],
      },
      {
        ...DEMO_ISSUES[1],
        key: 'CYC-2',
        links: [
          {
            id: 'c2',
            type: 'blocks',
            direction: 'outward',
            targetKey: 'CYC-1',
            targetSummary: 'First',
            targetStatus: 'Blocked',
          },
        ],
      },
    ];
    const cyclicAnalysis = analyzeDependencies('CYC-1', cyclicIssues);
    expect(cyclicAnalysis.cycles.length).toBeGreaterThanOrEqual(1);
  });

  it('identifies evidence-backed risks and computes explainable confidence scores', () => {
    const dependencies = analyzeDependencies('SHIP', DEMO_ISSUES);
    const decisionConflicts = detectDecisionConflicts(DEMO_DECISIONS);
    const risks = analyzeEngineeringRisks({
      issues: DEMO_ISSUES,
      docs: DEMO_CONFLUENCE_DOCS,
      decisionConflicts,
      dependencies,
      staleDocThresholdDays: 90,
    });

    expect(risks.some((r) => r.category === 'blocker' && r.affectedIssueKeys.includes('SHIP-101'))).toBe(true);
    expect(risks.some((r) => r.category === 'conflicting_decision')).toBe(true);
    expect(risks.some((r) => r.category === 'stale_documentation')).toBe(true);
    expect(risks.some((r) => r.category === 'ownership_gap' && r.affectedIssueKeys.includes('SHIP-103'))).toBe(true);
    expect(risks.every((r) => r.sources.length > 0)).toBe(true);

    const confidence = computeDeliveryConfidence(risks);
    expect(confidence.score).toBeGreaterThanOrEqual(0);
    expect(confidence.score).toBeLessThan(100);
    expect(confidence.disclaimer).toContain('Not a statistically validated probability');
    expect(confidence.deductions.length).toBe(6);

    const cleanConfidence = computeDeliveryConfidence([]);
    expect(cleanConfidence.score).toBe(100);
    expect(cleanConfidence.band).toBe('Healthy');
  });
});
