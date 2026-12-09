import type {
  ConfluenceDocSummary,
  DecisionConflict,
  DecisionRecord,
  JiraIssueSummary,
} from '../types/domain.js';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'must',
  'should',
  'when',
  'what',
  'where',
  'which',
  'about',
  'using',
  'across',
  'before',
  'after',
  'over',
  'under',
  'have',
  'will',
  'are',
  'was',
  'were',
  'been',
]);

const OPPOSING_CONCEPT_PAIRS: Array<[string[], string[], string]> = [
  [
    ['stateless', 'jwt', 'no central session', 'without central session'],
    ['stateful', 'redis session', 'session store', 'centralized session', 'cookie'],
    'Stateless JWT authentication conflicts with stateful centralized session/cookie storage.',
  ],
  [
    ['async', 'asynchronous', 'queue', 'event-driven'],
    ['synchronous', 'blocking call', 'inline sync'],
    'Asynchronous queue architecture conflicts with synchronous inline processing.',
  ],
  [
    ['graphql'],
    ['rest-only', 'pure rest'],
    'GraphQL API strategy conflicts with REST-only API standardization.',
  ],
  [
    ['monolith', 'modular monolith'],
    ['microservice', 'microservices', 'separate service'],
    'Monolithic service consolidation conflicts with microservice decomposition.',
  ],
  [
    ['forge kvs', 'native storage', 'kvs'],
    ['external database', 'external postgres', 'rds', 'dynamodb'],
    'Forge-native KVS storage conflicts with external database dependency.',
  ],
];

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

function decisionFullText(d: DecisionRecord): string {
  return `${d.title} ${d.rationale} ${d.impactArea} ${d.tags.join(' ')} ${d.linkedIssueKeys.join(' ')}`.toLowerCase();
}

export function matchDecisionsForIssue(
  issue: JiraIssueSummary,
  decisions: DecisionRecord[],
  relatedDocs: ConfluenceDocSummary[] = []
): DecisionRecord[] {
  const issueTokens = new Set(
    tokenize(
      `${issue.summary} ${issue.description} ${issue.labels.join(' ')} ${issue.components.join(' ')}`
    )
  );
  const docPageIds = new Set(relatedDocs.map((d) => d.id));

  const scored = decisions
    .map((decision) => {
      let score = 0;

      if (decision.linkedIssueKeys.includes(issue.key)) {
        score += 10;
      }
      if (decision.linkedPageIds.some((pid) => docPageIds.has(pid))) {
        score += 4;
      }

      const dTokens = tokenize(`${decision.title} ${decision.rationale} ${decision.impactArea}`);
      for (const token of dTokens) {
        if (issueTokens.has(token)) {
          score += 1.5;
        }
      }
      for (const tag of decision.tags) {
        if (issueTokens.has(tag.toLowerCase())) {
          score += 2.5;
        }
      }

      return { decision, score };
    })
    .filter((item) => item.score >= 3)
    .sort((a, b) => b.score - a.score);

  return scored.map((item) => item.decision);
}

export function searchDecisions(
  query: string,
  decisions: DecisionRecord[]
): DecisionRecord[] {
  const normalized = query.trim().toLowerCase();
  const queryTokens = tokenize(query);

  return decisions
    .map((decision) => {
      let score = 0;
      const text = decisionFullText(decision);
      if (decision.linkedIssueKeys.some((k) => k.toLowerCase() === normalized)) {
        score += 12;
      }
      if (decision.id.toLowerCase() === normalized) {
        score += 12;
      }
      if (text.includes(normalized)) {
        score += 6;
      }
      for (const token of queryTokens) {
        if (decision.title.toLowerCase().includes(token)) score += 3;
        if (decision.impactArea.toLowerCase().includes(token)) score += 2.5;
        if (decision.tags.some((t) => t.toLowerCase().includes(token))) score += 2.5;
        if (decision.rationale.toLowerCase().includes(token)) score += 1.5;
      }
      return { decision, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.decision);
}

export function detectDecisionConflicts(decisions: DecisionRecord[]): DecisionConflict[] {
  const conflicts: DecisionConflict[] = [];
  const activeDecisions = decisions.filter((d) => d.status !== 'superseded');

  for (let i = 0; i < activeDecisions.length; i++) {
    for (let j = i + 1; j < activeDecisions.length; j++) {
      const a = activeDecisions[i];
      const b = activeDecisions[j];
      const textA = decisionFullText(a);
      const textB = decisionFullText(b);

      const sameImpact =
        a.impactArea.toLowerCase() === b.impactArea.toLowerCase() ||
        a.linkedIssueKeys.some((k) => b.linkedIssueKeys.includes(k));

      if (!sameImpact) {
        continue;
      }

      for (const [side1, side2, explanation] of OPPOSING_CONCEPT_PAIRS) {
        const aHas1 = side1.some((kw) => textA.includes(kw));
        const aHas2 = side2.some((kw) => textA.includes(kw));
        const bHas1 = side1.some((kw) => textB.includes(kw));
        const bHas2 = side2.some((kw) => textB.includes(kw));

        if ((aHas1 && bHas2) || (aHas2 && bHas1)) {
          const matchedTerms = [
            ...side1.filter((kw) => textA.includes(kw) || textB.includes(kw)),
            ...side2.filter((kw) => textA.includes(kw) || textB.includes(kw)),
          ];

          const severity =
            a.status === 'accepted' && b.status === 'accepted' ? 'critical' : 'high';

          conflicts.push({
            id: `conflict-${a.id}-${b.id}`,
            decisionA: a,
            decisionB: b,
            conflictType: 'opposing_decisions',
            severity,
            reason: `${explanation} (${a.id} [${a.status}] vs ${b.id} [${b.status}] in ${a.impactArea}).`,
            matchedTerms: Array.from(new Set(matchedTerms)),
            sources: [a.source, b.source],
          });
          break;
        }
      }
    }
  }

  return conflicts;
}

export function detectProposedChangeConflicts(
  proposedChange: string,
  decisions: DecisionRecord[]
): DecisionConflict[] {
  const normalizedChange = proposedChange.toLowerCase();
  const conflicts: DecisionConflict[] = [];

  for (const decision of decisions) {
    if (decision.status === 'superseded') continue;
    const textD = decisionFullText(decision);

    for (const [side1, side2, explanation] of OPPOSING_CONCEPT_PAIRS) {
      const dHas1 = side1.some((kw) => textD.includes(kw));
      const dHas2 = side2.some((kw) => textD.includes(kw));
      const cHas1 = side1.some((kw) => normalizedChange.includes(kw));
      const cHas2 = side2.some((kw) => normalizedChange.includes(kw));

      if ((dHas1 && cHas2) || (dHas2 && cHas1)) {
        const matchedTerms = [
          ...side1.filter((kw) => textD.includes(kw) || normalizedChange.includes(kw)),
          ...side2.filter((kw) => textD.includes(kw) || normalizedChange.includes(kw)),
        ];

        conflicts.push({
          id: `proposed-conflict-${decision.id}`,
          decisionA: decision,
          conflictType: 'proposed_change_conflict',
          severity: decision.status === 'accepted' ? 'critical' : 'high',
          reason: `Proposed change conflicts with ${decision.id} ("${decision.title}"): ${explanation}`,
          matchedTerms: Array.from(new Set(matchedTerms)),
          sources: [decision.source],
        });
        break;
      }
    }
  }

  return conflicts;
}
