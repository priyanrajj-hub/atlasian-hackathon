import type {
  ConfidenceDeduction,
  DeliveryConfidenceReport,
  EngineeringRisk,
  RiskCategory,
} from '../types/domain.js';

interface RuleSpec {
  category: RiskCategory;
  label: string;
  pointsPerItem: number;
  cappedMaxDeduction: number;
  rationale: string;
}

const SCORING_RULES: RuleSpec[] = [
  {
    category: 'blocker',
    label: 'Open Blockers',
    pointsPerItem: 12,
    cappedMaxDeduction: 30,
    rationale: 'Each unresolved blocker directly halts downstream execution (-12 pts each, max -30).',
  },
  {
    category: 'conflicting_decision',
    label: 'Conflicting Decisions',
    pointsPerItem: 15,
    cappedMaxDeduction: 25,
    rationale: 'Architectural contradictions create rework risk across teams (-15 pts each, max -25).',
  },
  {
    category: 'missing_dependency',
    label: 'Dependency & Cycle Risks',
    pointsPerItem: 8,
    cappedMaxDeduction: 20,
    rationale: 'Untracked or circular dependencies obscure critical path slippage (-8 pts each, max -20).',
  },
  {
    category: 'stale_documentation',
    label: 'Stale Documentation',
    pointsPerItem: 5,
    cappedMaxDeduction: 15,
    rationale: 'Outdated Confluence specs linked to active work increase implementation drift (-5 pts each, max -15).',
  },
  {
    category: 'ownership_gap',
    label: 'Ownership Gaps',
    pointsPerItem: 6,
    cappedMaxDeduction: 15,
    rationale: 'Unassigned active or high-priority work lacks clear accountability (-6 pts each, max -15).',
  },
  {
    category: 'unresolved_work',
    label: 'Aging High-Priority Work',
    pointsPerItem: 4,
    cappedMaxDeduction: 10,
    rationale: 'Long-lived high-priority items indicate potential scope or capacity friction (-4 pts each, max -10).',
  },
];

export function computeDeliveryConfidence(risks: EngineeringRisk[]): DeliveryConfidenceReport {
  const counts = new Map<RiskCategory, number>();
  for (const risk of risks) {
    counts.set(risk.category, (counts.get(risk.category) ?? 0) + 1);
  }

  let totalDeduction = 0;
  const deductions: ConfidenceDeduction[] = SCORING_RULES.map((rule) => {
    const count = counts.get(rule.category) ?? 0;
    const actualDeduction = Math.min(count * rule.pointsPerItem, rule.cappedMaxDeduction);
    totalDeduction += actualDeduction;

    return {
      category: rule.category,
      label: rule.label,
      count,
      pointsPerItem: rule.pointsPerItem,
      cappedMaxDeduction: rule.cappedMaxDeduction,
      actualDeduction,
      rationale: rule.rationale,
    };
  });

  const score = Math.max(0, Math.min(100, 100 - totalDeduction));

  let band: DeliveryConfidenceReport['band'] = 'Healthy';
  if (score < 45) {
    band = 'Critical';
  } else if (score < 65) {
    band = 'At Risk';
  } else if (score < 85) {
    band = 'Watch';
  }

  return {
    score,
    band,
    methodologySummary:
      `Score = 100 - sum(category deductions) = 100 - ${totalDeduction} = ${score}/100. ` +
      'Each risk category has a deterministic weight and cap derived directly from observed Jira, Confluence, Decision Memory, and Teamwork Graph evidence.',
    disclaimer:
      'Deterministic operational health index based on current workspace signals. Not a statistically validated probability of delivery success.',
    deductions,
    metrics: {
      openBlockers: counts.get('blocker') ?? 0,
      dependencyRisks: counts.get('missing_dependency') ?? 0,
      staleDocsCount: counts.get('stale_documentation') ?? 0,
      decisionConflicts: counts.get('conflicting_decision') ?? 0,
      ownershipGaps: counts.get('ownership_gap') ?? 0,
      unresolvedHighPriority: counts.get('unresolved_work') ?? 0,
    },
  };
}
