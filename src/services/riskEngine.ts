import type {
  ConfluenceDocSummary,
  DecisionConflict,
  DependencyAnalysis,
  EngineeringRisk,
  EvidenceSource,
  JiraIssueSummary,
} from '../types/domain.js';

export interface RiskAnalysisInput {
  issues: JiraIssueSummary[];
  docs: ConfluenceDocSummary[];
  decisionConflicts: DecisionConflict[];
  dependencies: DependencyAnalysis;
  staleDocThresholdDays?: number;
}

function issueSource(issue: JiraIssueSummary, excerpt?: string): EvidenceSource {
  return {
    type: 'jira_issue',
    id: issue.key,
    title: `${issue.key}: ${issue.summary}`,
    url: issue.url,
    excerpt,
  };
}

function docSource(doc: ConfluenceDocSummary): EvidenceSource {
  return {
    type: 'confluence_page',
    id: doc.id,
    title: doc.title,
    url: doc.url,
    excerpt: `Last updated ${doc.ageDays} days ago by ${doc.author}`,
  };
}

export function analyzeEngineeringRisks(input: RiskAnalysisInput): EngineeringRisk[] {
  const risks: EngineeringRisk[] = [];
  const staleThreshold = input.staleDocThresholdDays ?? 90;
  const issueMap = new Map(input.issues.map((i) => [i.key, i]));

  // 1. Critical & High Blockers
  for (const issue of input.issues) {
    if (issue.statusCategory === 'Done') continue;

    const unresolvedBlockers = issue.links.filter(
      (l) =>
        (l.type === 'is_blocked_by' || l.type === 'depends_on') &&
        l.targetStatus.toLowerCase() !== 'done'
    );

    const isExplicitlyBlocked = issue.status.toLowerCase().includes('blocked');

    if (unresolvedBlockers.length > 0 || isExplicitlyBlocked) {
      const severity =
        issue.priority === 'Highest' || unresolvedBlockers.length >= 2
          ? 'critical'
          : 'high';
      const blockerKeys = unresolvedBlockers.map((b) => b.targetKey);
      const sources: EvidenceSource[] = [issueSource(issue, `Status: ${issue.status}`)];
      for (const bKey of blockerKeys) {
        const bIssue = issueMap.get(bKey);
        if (bIssue) {
          sources.push(issueSource(bIssue, `Blocks ${issue.key} (${bIssue.status})`));
        }
      }

      risks.push({
        id: `risk-blocker-${issue.key}`,
        category: 'blocker',
        severity,
        title: `${issue.key} is blocked${blockerKeys.length ? ` by ${blockerKeys.join(', ')}` : ''}`,
        explanation: `${issue.summary} (${issue.priority} priority) cannot advance cleanly until blocking dependencies are resolved.`,
        evidence:
          blockerKeys.length > 0
            ? `Unresolved inward blocking links: ${unresolvedBlockers
                .map((b) => `${b.targetKey} [${b.targetStatus}]`)
                .join(', ')}.`
            : `Issue status is "${issue.status}" without linked resolution.`,
        sources,
        recommendedAction:
          blockerKeys.length > 0
            ? `Prioritize resolving ${blockerKeys[0]} and confirm unblocking criteria with ${issue.assignee ?? 'the squad lead'}.`
            : `Identify and link the blocking issue or clear the Blocked flag on ${issue.key}.`,
        affectedIssueKeys: [issue.key, ...blockerKeys],
      });
    }
  }

  // 2. Conflicting Decisions
  for (const conflict of input.decisionConflicts) {
    const affected = Array.from(
      new Set([
        ...conflict.decisionA.linkedIssueKeys,
        ...(conflict.decisionB?.linkedIssueKeys ?? []),
      ])
    );

    risks.push({
      id: `risk-${conflict.id}`,
      category: 'conflicting_decision',
      severity: conflict.severity,
      title: `Architectural decision conflict: ${conflict.decisionA.id}${conflict.decisionB ? ` vs ${conflict.decisionB.id}` : ''}`,
      explanation: conflict.reason,
      evidence: `Conflicting concepts detected (${conflict.matchedTerms.join(', ')}) across active decision records.`,
      sources: conflict.sources,
      recommendedAction: `Hold an ADR reconciliation review between ${conflict.decisionA.owner}${conflict.decisionB ? ` and ${conflict.decisionB.owner}` : ''} and mark the obsolete option as superseded.`,
      affectedIssueKeys: affected,
    });
  }

  // 3. Missing Dependencies & Cycles
  for (const missing of input.dependencies.missingLinks) {
    risks.push({
      id: `risk-missing-dep-${missing.issueKey}`,
      category: 'missing_dependency',
      severity: 'medium',
      title: `Untracked dependency reference in ${missing.issueKey}`,
      explanation: missing.hint,
      evidence: `Issue text or status indicates dependency without a formal Jira "blocks" / "is blocked by" link.`,
      sources: [missing.source],
      recommendedAction: `Add explicit Jira issue links on ${missing.issueKey} so delivery tracking and blast-radius graphs stay accurate.`,
      affectedIssueKeys: [missing.issueKey],
    });
  }

  for (const cycle of input.dependencies.cycles) {
    const cycleIssues = cycle
      .map((k) => issueMap.get(k))
      .filter((i): i is JiraIssueSummary => Boolean(i));
    risks.push({
      id: `risk-cycle-${cycle.join('-')}`,
      category: 'missing_dependency',
      severity: 'critical',
      title: `Circular dependency detected: ${cycle.join(' -> ')}`,
      explanation: `Circular blocking chain prevents sequential delivery unless one dependency link is broken or scoped down.`,
      evidence: `Directed dependency cycle across ${cycle.length - 1} issues.`,
      sources: cycleIssues.map((i) => issueSource(i, 'Part of dependency cycle')),
      recommendedAction: `Split scope or invert the blocking relationship between ${cycle[0]} and ${cycle[1]}.`,
      affectedIssueKeys: Array.from(new Set(cycle)),
    });
  }

  // 4. Stale Documentation linked to active work
  for (const doc of input.docs) {
    if (doc.ageDays >= staleThreshold || doc.isStale) {
      const linkedActive = doc.linkedIssueKeys
        .map((k) => issueMap.get(k))
        .filter((i): i is JiraIssueSummary => i !== undefined)
        .filter((i) => i.statusCategory !== 'Done');

      if (linkedActive.length > 0 || doc.ageDays >= staleThreshold) {
        risks.push({
          id: `risk-stale-doc-${doc.id}`,
          category: 'stale_documentation',
          severity: linkedActive.length > 0 ? 'high' : 'medium',
          title: `Stale Confluence documentation: "${doc.title}" (${doc.ageDays}d old)`,
          explanation:
            linkedActive.length > 0
              ? `Documentation has not been updated in ${doc.ageDays} days while active Jira issues (${linkedActive.map((i) => i.key).join(', ')}) depend on it.`
              : `Confluence page exceeds the ${staleThreshold}-day freshness threshold (${doc.ageDays} days old).`,
          evidence: `Last modified ${doc.lastUpdatedAt} (${doc.ageDays} days ago).`,
          sources: [docSource(doc), ...linkedActive.map((i) => issueSource(i, 'Active linked work'))],
          recommendedAction: `Review and refresh "${doc.title}" with current architecture owners or archive it if superseded.`,
          affectedIssueKeys: linkedActive.map((i) => i.key),
        });
      }
    }
  }

  // 5. Ownership Gaps (Unassigned active or high-priority work)
  for (const issue of input.issues) {
    if (issue.statusCategory === 'Done') continue;
    if (!issue.assignee && (issue.statusCategory === 'In Progress' || issue.priority === 'High' || issue.priority === 'Highest')) {
      risks.push({
        id: `risk-ownership-${issue.key}`,
        category: 'ownership_gap',
        severity: issue.priority === 'Highest' || issue.statusCategory === 'In Progress' ? 'high' : 'medium',
        title: `Ownership gap: ${issue.key} has no assignee`,
        explanation: `${issue.summary} is ${issue.status} (${issue.priority} priority) with no assigned owner.`,
        evidence: `Jira assignee field is null while issue is active (${issue.status}).`,
        sources: [issueSource(issue, 'Unassigned active issue')],
        recommendedAction: `Assign an engineering owner to ${issue.key} during triage.`,
        affectedIssueKeys: [issue.key],
      });
    }
  }

  // 6. Unresolved High-Priority Work Aging (>14 days without completion)
  for (const issue of input.issues) {
    if (issue.statusCategory === 'Done') continue;
    const ageMs = Date.now() - new Date(issue.createdAt).getTime();
    const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
    const alreadyBlocker = risks.some(
      (r) => r.category === 'blocker' && r.affectedIssueKeys.includes(issue.key)
    );
    if ((issue.priority === 'Highest' || issue.priority === 'High') && ageDays >= 14 && !alreadyBlocker) {
      risks.push({
        id: `risk-aging-${issue.key}`,
        category: 'unresolved_work',
        severity: issue.priority === 'Highest' ? 'high' : 'medium',
        title: `Aging ${issue.priority}-priority issue: ${issue.key} (${ageDays}d open)`,
        explanation: `${issue.summary} has remained open for ${ageDays} days in "${issue.status}" state.`,
        evidence: `Created ${issue.createdAt} (${ageDays} days ago), currently ${issue.status}.`,
        sources: [issueSource(issue, `Open for ${ageDays} days`)],
        recommendedAction: `Confirm target milestone date and break down ${issue.key} if scope is stalling.`,
        affectedIssueKeys: [issue.key],
      });
    }
  }

  const severityRank: Record<EngineeringRisk['severity'], number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
  };

  return risks.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
}
