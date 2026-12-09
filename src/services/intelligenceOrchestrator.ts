import {
  DEMO_CONFLUENCE_DOCS,
  DEMO_ISSUES,
  DEMO_PROJECT_KEY,
  DEMO_PROJECT_NAME,
} from '../data/demoWorkspace';
import type {
  ConfluenceDocSummary,
  DataMode,
  DecisionConflict,
  DecisionRecord,
  DeliveryReport,
  EvidenceSource,
  IssueContextReport,
  JiraIssueSummary,
  ProjectIntelligenceReport,
} from '../types/domain';
import {
  assertWriteAuthorized,
  sanitizeUntrustedText,
  validateCreateDecisionInput,
  validateCreateMitigationInput,
  validateIssueKey,
  validatePageId,
  validateProjectKey,
  validateSearchQuery,
} from '../utils/security';
import { fetchConfluencePageById, searchConfluencePages } from './confluenceService';
import { computeDeliveryConfidence } from './confidenceEngine';
import {
  detectDecisionConflicts,
  detectProposedChangeConflicts,
  matchDecisionsForIssue,
  searchDecisions,
} from './decisionEngine';
import { analyzeDependencies } from './dependencyEngine';
import {
  createJiraMitigationIssue,
  fetchJiraIssue,
  fetchJiraProjectIssues,
  fetchJiraProjects,
  type JiraProjectSummary,
} from './jiraService';
import { analyzeEngineeringRisks } from './riskEngine';
import {
  getSettings,
  listDecisions,
  recordAuditEntry,
  saveDecision,
} from './storageService';
import { fetchTeamworkGraphInsights } from './teamworkGraphService';

export interface ExecutionContext {
  accountId?: string;
  cloudId?: string;
  displayName?: string;
  isForgeRuntime?: boolean;
}

function hasLiveAtlassianContext(ctx: ExecutionContext): boolean {
  return Boolean(ctx.isForgeRuntime || process.env.FORGE_APP_ID || ctx.cloudId);
}

function dedupeSources(sources: EvidenceSource[]): EvidenceSource[] {
  const seen = new Set<string>();
  const out: EvidenceSource[] = [];
  for (const s of sources) {
    const key = `${s.type}:${s.id}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  }
  return out;
}

function matchDocsForIssue(
  issue: JiraIssueSummary,
  docs: ConfluenceDocSummary[]
): ConfluenceDocSummary[] {
  const tokens = new Set(
    `${issue.summary} ${issue.description} ${issue.labels.join(' ')} ${issue.components.join(' ')}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3)
  );

  return docs
    .map((doc) => {
      let score = 0;
      if (doc.linkedIssueKeys.includes(issue.key)) score += 10;
      const docText = `${doc.title} ${doc.excerpt} ${doc.tags.join(' ')}`.toLowerCase();
      for (const t of tokens) {
        if (docText.includes(t)) score += 1;
      }
      return { doc, score };
    })
    .filter((entry) => entry.score >= 3)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.doc);
}

export async function listAvailableProjects(
  ctx: ExecutionContext
): Promise<{ projects: JiraProjectSummary[]; dataMode: DataMode }> {
  const settings = await getSettings();
  if (hasLiveAtlassianContext(ctx)) {
    try {
      const liveProjects = await fetchJiraProjects();
      if (liveProjects.length > 0) {
        const projects =
          settings.enableDemoFallback && !liveProjects.some((p) => p.key === DEMO_PROJECT_KEY)
            ? [
                ...liveProjects,
                {
                  key: DEMO_PROJECT_KEY,
                  name: DEMO_PROJECT_NAME,
                  id: 'demo-ship',
                  projectTypeKey: 'software',
                },
              ]
            : liveProjects;
        return { projects, dataMode: 'live' };
      }
    } catch {
      if (!settings.enableDemoFallback) {
        throw new Error('Unable to load Jira projects and Demo Workspace fallback is disabled.');
      }
    }
  }

  return {
    projects: [
      {
        key: DEMO_PROJECT_KEY,
        name: DEMO_PROJECT_NAME,
        id: 'demo-ship',
        projectTypeKey: 'software',
      },
    ],
    dataMode: 'demo',
  };
}

async function loadWorkspaceDataset(
  projectKeyInput: string | undefined,
  ctx: ExecutionContext
): Promise<{
  projectKey: string;
  projectName: string;
  dataMode: DataMode;
  issues: JiraIssueSummary[];
  docs: ConfluenceDocSummary[];
  decisions: DecisionRecord[];
}> {
  const settings = await getSettings();
  const projectKey = validateProjectKey(projectKeyInput ?? settings.defaultProjectKey ?? DEMO_PROJECT_KEY);
  const decisions = await listDecisions();

  if (hasLiveAtlassianContext(ctx) && projectKey !== DEMO_PROJECT_KEY) {
    const [liveProjects, liveIssues, liveDocs] = await Promise.all([
      fetchJiraProjects().catch(() => [] as JiraProjectSummary[]),
      fetchJiraProjectIssues(projectKey, 40),
      searchConfluencePages(projectKey, settings.staleDocThresholdDays, 15).catch(
        () => [] as ConfluenceDocSummary[]
      ),
    ]);

    const projMeta = liveProjects.find((p) => p.key === projectKey);
    return {
      projectKey,
      projectName: projMeta?.name ?? `Project ${projectKey}`,
      dataMode: 'live',
      issues: liveIssues,
      docs: liveDocs,
      decisions,
    };
  }

  if (hasLiveAtlassianContext(ctx) && projectKey === DEMO_PROJECT_KEY) {
    // Check if the live site actually has a real project named SHIP
    try {
      const liveProjects = await fetchJiraProjects();
      const liveShip = liveProjects.find((p) => p.key === DEMO_PROJECT_KEY);
      if (liveShip) {
        const [liveIssues, liveDocs] = await Promise.all([
          fetchJiraProjectIssues(DEMO_PROJECT_KEY, 40),
          searchConfluencePages(DEMO_PROJECT_KEY, settings.staleDocThresholdDays, 15).catch(
            () => [] as ConfluenceDocSummary[]
          ),
        ]);
        return {
          projectKey: liveShip.key,
          projectName: liveShip.name,
          dataMode: 'live',
          issues: liveIssues,
          docs: liveDocs,
          decisions,
        };
      }
      if (!settings.enableDemoFallback && liveProjects.length > 0) {
        const first = liveProjects[0];
        const [liveIssues, liveDocs] = await Promise.all([
          fetchJiraProjectIssues(first.key, 40),
          searchConfluencePages(first.key, settings.staleDocThresholdDays, 15).catch(
            () => [] as ConfluenceDocSummary[]
          ),
        ]);
        return {
          projectKey: first.key,
          projectName: first.name,
          dataMode: 'live',
          issues: liveIssues,
          docs: liveDocs,
          decisions,
        };
      }
    } catch {
      if (!settings.enableDemoFallback) {
        throw new Error('Live Jira connection failed and Demo Workspace fallback is disabled.');
      }
    }
  }

  if (!settings.enableDemoFallback && !hasLiveAtlassianContext(ctx)) {
    throw new Error('No live Atlassian context detected and Demo Workspace fallback is disabled.');
  }

  return {
    projectKey: DEMO_PROJECT_KEY,
    projectName: DEMO_PROJECT_NAME,
    dataMode: 'demo',
    issues: DEMO_ISSUES,
    docs: DEMO_CONFLUENCE_DOCS.map((d) => ({
      ...d,
      isStale: d.ageDays >= settings.staleDocThresholdDays,
    })),
    decisions,
  };
}

export async function getProjectIntelligence(
  projectKeyInput: string | undefined,
  ctx: ExecutionContext
): Promise<ProjectIntelligenceReport> {
  const settings = await getSettings();
  const dataset = await loadWorkspaceDataset(projectKeyInput, ctx);

  const dependencies = analyzeDependencies(dataset.projectKey, dataset.issues);
  const projectIssueKeys = new Set(dataset.issues.map((i) => i.key));
  const relevantDecisions = dataset.decisions.filter(
    (d) =>
      d.linkedIssueKeys.some((k) => projectIssueKeys.has(k)) ||
      (dataset.dataMode === 'demo' && d.dataMode === 'demo') ||
      d.dataMode === 'live'
  );

  const decisionConflicts = detectDecisionConflicts(relevantDecisions);
  const risks = analyzeEngineeringRisks({
    issues: dataset.issues,
    docs: dataset.docs,
    decisionConflicts,
    dependencies,
    staleDocThresholdDays: settings.staleDocThresholdDays,
  });
  const confidence = computeDeliveryConfidence(risks);
  const teamworkGraph = await fetchTeamworkGraphInsights({
    accountId: ctx.accountId,
    cloudId: ctx.cloudId,
    confluencePageId: dataset.docs[0]?.id,
    allowDemoFallback: settings.enableDemoFallback,
  });

  const recommendedActions: ProjectIntelligenceReport['recommendedActions'] = risks
    .slice(0, 5)
    .map((risk, idx) => ({
      id: `act-${idx + 1}`,
      title: risk.recommendedAction,
      priority: risk.severity,
      rationale: `${risk.title} — ${risk.evidence}`,
      targetIssueKey: risk.affectedIssueKeys[0],
      actionType:
        risk.category === 'blocker'
          ? 'resolve_blocker'
          : risk.category === 'conflicting_decision'
            ? 'resolve_conflict'
            : risk.category === 'stale_documentation'
              ? 'update_doc'
              : risk.category === 'ownership_gap'
                ? 'assign_owner'
                : 'create_task',
    }));

  return {
    projectKey: dataset.projectKey,
    projectName: dataset.projectName,
    dataMode: dataset.dataMode,
    issues: dataset.issues,
    docs: dataset.docs,
    decisions: relevantDecisions,
    decisionConflicts,
    risks,
    confidence,
    dependencies,
    teamworkGraph,
    recommendedActions,
    generatedAt: new Date().toISOString(),
  };
}

export async function investigateIssueContext(
  rawIssueKey: string,
  ctx: ExecutionContext
): Promise<IssueContextReport> {
  const issueKey = validateIssueKey(rawIssueKey);
  const settings = await getSettings();
  const decisions = await listDecisions();

  let issue: JiraIssueSummary | undefined;
  let allIssues: JiraIssueSummary[] = [];
  let docs: ConfluenceDocSummary[] = [];
  let dataMode: DataMode = 'demo';

  if (hasLiveAtlassianContext(ctx) && !issueKey.startsWith(`${DEMO_PROJECT_KEY}-`)) {
    issue = await fetchJiraIssue(issueKey);
    dataMode = 'live';
    const [projectIssues, confluenceDocs] = await Promise.all([
      fetchJiraProjectIssues(issue.projectKey, 35).catch(() => [issue!]),
      searchConfluencePages(
        `${issue.key} ${issue.labels[0] ?? issue.summary.split(' ').slice(0, 3).join(' ')}`,
        settings.staleDocThresholdDays,
        10
      ).catch(() => [] as ConfluenceDocSummary[]),
    ]);
    allIssues = projectIssues.some((i) => i.key === issue!.key)
      ? projectIssues
      : [issue, ...projectIssues];
    docs = confluenceDocs;
  } else if (hasLiveAtlassianContext(ctx) && issueKey.startsWith(`${DEMO_PROJECT_KEY}-`)) {
    try {
      issue = await fetchJiraIssue(issueKey);
      dataMode = 'live';
      allIssues = await fetchJiraProjectIssues(issue.projectKey, 35).catch(() => [issue!]);
      docs = await searchConfluencePages(issue.key, settings.staleDocThresholdDays, 10).catch(
        () => []
      );
    } catch {
      if (!settings.enableDemoFallback) {
        throw new Error(`Issue ${issueKey} was not found in Jira.`);
      }
    }
  }

  if (!issue) {
    if (!settings.enableDemoFallback) {
      throw new Error(`Issue ${issueKey} not found and Demo Workspace fallback is disabled.`);
    }
    const demoIssue = DEMO_ISSUES.find((i) => i.key === issueKey);
    if (!demoIssue) {
      throw new Error(
        `Issue "${issueKey}" not found in Demo Workspace (available keys: ${DEMO_ISSUES.map((i) => i.key).join(', ')}).`
      );
    }
    issue = demoIssue;
    allIssues = DEMO_ISSUES;
    docs = DEMO_CONFLUENCE_DOCS.map((d) => ({
      ...d,
      isStale: d.ageDays >= settings.staleDocThresholdDays,
    }));
    dataMode = 'demo';
  }

  const relatedKeys = new Set(issue.links.map((l) => l.targetKey));
  const relatedIssues = allIssues.filter((i) => relatedKeys.has(i.key));
  const relevantDocs =
    dataMode === 'demo' ? matchDocsForIssue(issue, docs) : docs.slice(0, 8);
  const relatedDecisions = matchDecisionsForIssue(issue, decisions, relevantDocs);
  const decisionConflicts = detectDecisionConflicts(relatedDecisions);
  const dependencies = analyzeDependencies(issue.key, allIssues);
  const risks = analyzeEngineeringRisks({
    issues: [issue, ...relatedIssues],
    docs: relevantDocs,
    decisionConflicts,
    dependencies,
    staleDocThresholdDays: settings.staleDocThresholdDays,
  });

  const teamworkGraph = await fetchTeamworkGraphInsights({
    accountId: ctx.accountId,
    cloudId: ctx.cloudId,
    confluencePageId: relevantDocs[0]?.id,
    allowDemoFallback: settings.enableDemoFallback,
  });

  const downstreamText =
    dependencies.downstreamDependents.length > 0
      ? `Unblocks ${dependencies.downstreamDependents.length} downstream work item(s) (${dependencies.downstreamDependents.map((d) => d.key).join(', ')}).`
      : 'No downstream Jira issues depend directly on this ticket.';
  const blockerText =
    dependencies.upstreamBlockers.length > 0
      ? `Currently constrained by ${dependencies.upstreamBlockers.length} upstream blocker(s): ${dependencies.upstreamBlockers.map((b) => `${b.key} [${b.status}]`).join(', ')}.`
      : 'No unresolved upstream Jira blockers detected.';
  const decisionText =
    relatedDecisions.length > 0
      ? `Governed by ${relatedDecisions.length} recorded decision(s) (${relatedDecisions.map((d) => d.id).join(', ')})${decisionConflicts.length > 0 ? ` with ${decisionConflicts.length} active conflict(s) requiring reconciliation` : ''}.`
      : 'No explicit technical decisions linked yet — consider logging one in Decision Memory.';

  const whyThisMatters = `${issue.key} ("${issue.summary}") is a ${issue.priority}-priority ${issue.issueType} in ${issue.projectKey}. ${downstreamText} ${blockerText} ${decisionText}`;

  const recommendedActions = risks.slice(0, 4).map((r) => r.recommendedAction);
  if (relatedDecisions.length === 0) {
    recommendedActions.push(
      `Log the architectural rationale for ${issue.key} in SHIPMIND Decision Memory.`
    );
  }

  const sources: EvidenceSource[] = dedupeSources([
    {
      type: 'jira_issue',
      id: issue.key,
      title: `${issue.key}: ${issue.summary}`,
      url: issue.url,
      excerpt: `${issue.status} | Priority: ${issue.priority}`,
    },
    ...relatedIssues.map(
      (ri): EvidenceSource => ({
        type: 'jira_issue',
        id: ri.key,
        title: `${ri.key}: ${ri.summary}`,
        url: ri.url,
      })
    ),
    ...relevantDocs.map(
      (doc): EvidenceSource => ({
        type: 'confluence_page',
        id: doc.id,
        title: doc.title,
        url: doc.url,
        excerpt: `Updated ${doc.ageDays}d ago`,
      })
    ),
    ...relatedDecisions.map((d) => d.source),
    ...teamworkGraph.sources,
  ]);

  return {
    issue,
    relatedIssues,
    relevantDocs,
    relatedDecisions,
    decisionConflicts,
    dependencies,
    risks,
    teamworkGraph,
    whyThisMatters,
    recommendedActions: Array.from(new Set(recommendedActions)),
    sources,
    dataMode,
    generatedAt: new Date().toISOString(),
  };
}

export async function findRelatedDecisionsContext(params: {
  query: string;
  proposedChange?: string;
}): Promise<{
  query: string;
  decisions: DecisionRecord[];
  conflicts: DecisionConflict[];
  sources: EvidenceSource[];
}> {
  const query = validateSearchQuery(params.query);
  const allDecisions = await listDecisions();
  const matched = searchDecisions(query, allDecisions);

  const globalConflicts = detectDecisionConflicts(
    matched.length > 0 ? matched : allDecisions
  );
  const proposedConflicts = params.proposedChange?.trim()
    ? detectProposedChangeConflicts(
        sanitizeUntrustedText(params.proposedChange, 1000),
        allDecisions
      )
    : [];

  const conflicts = [...proposedConflicts, ...globalConflicts];
  const sources = dedupeSources([
    ...matched.map((d) => d.source),
    ...conflicts.flatMap((c) => c.sources),
  ]);

  return {
    query,
    decisions: matched,
    conflicts,
    sources,
  };
}

export async function explainDependenciesContext(
  rawTargetKey: string,
  ctx: ExecutionContext
) {
  const trimmed = rawTargetKey.trim().toUpperCase();
  if (trimmed.includes('-')) {
    const issueKey = validateIssueKey(trimmed);
    const context = await investigateIssueContext(issueKey, ctx);
    return {
      targetKey: issueKey,
      dataMode: context.dataMode,
      dependencies: context.dependencies,
    };
  }
  const projectKey = validateProjectKey(trimmed);
  const projectReport = await getProjectIntelligence(projectKey, ctx);
  return {
    targetKey: projectKey,
    dataMode: projectReport.dataMode,
    dependencies: projectReport.dependencies,
  };
}

export async function generateDeliveryReportContext(
  projectKeyInput: string | undefined,
  ctx: ExecutionContext
): Promise<DeliveryReport> {
  const report = await getProjectIntelligence(projectKeyInput, ctx);

  const criticalCount = report.risks.filter((r) => r.severity === 'critical').length;
  const highCount = report.risks.filter((r) => r.severity === 'high').length;

  const executiveSummary =
    `Project ${report.projectKey} (${report.projectName}) currently holds a Delivery Confidence index of ` +
    `${report.confidence.score}/100 (${report.confidence.band}) across ${report.issues.length} tracked Jira issues ` +
    `and ${report.docs.length} Confluence documents. SHIPMIND identified ${report.risks.length} risk findings ` +
    `(${criticalCount} critical, ${highCount} high), ${report.decisionConflicts.length} decision conflict(s), ` +
    `and ${report.confidence.metrics.staleDocsCount} stale document(s).`;

  const sources = dedupeSources([
    ...report.risks.flatMap((r) => r.sources),
    ...report.decisions.map((d) => d.source),
    ...report.teamworkGraph.sources,
  ]);

  return {
    projectKey: report.projectKey,
    projectName: report.projectName,
    dataMode: report.dataMode,
    executiveSummary,
    confidence: report.confidence,
    topRisks: report.risks.slice(0, 6),
    keyDecisions: report.decisions.slice(0, 8),
    decisionConflicts: report.decisionConflicts,
    dependencyHighlights: [
      report.dependencies.summary,
      ...report.dependencies.missingLinks.map((m) => m.hint),
    ],
    recommendedActions: report.recommendedActions.map((a) => a.title),
    sources,
    generatedAt: new Date().toISOString(),
  };
}

export async function logEngineeringDecision(
  rawInput: Record<string, unknown>,
  ctx: ExecutionContext,
  options?: { enforceRovoWriteGuard?: boolean }
): Promise<{ decision: DecisionRecord; conflictsDetected: DecisionConflict[] }> {
  const settings = await getSettings();
  if (options?.enforceRovoWriteGuard) {
    assertWriteAuthorized({
      allowRovoWriteActions: settings.allowRovoWriteActions,
      hasUserContext: Boolean(ctx.accountId || !hasLiveAtlassianContext(ctx)),
    });
  }

  const validated = validateCreateDecisionInput(rawInput);
  const existing = await listDecisions();
  const nextNumber = existing.length + 1;
  const id = `DEC-${String(nextNumber).padStart(3, '0')}`;
  const now = new Date().toISOString();
  const owner = validated.owner || ctx.displayName || ctx.accountId || 'Engineering Lead';

  const record: DecisionRecord = {
    id,
    title: validated.title,
    rationale: validated.rationale,
    impactArea: validated.impactArea,
    status: validated.status ?? 'accepted',
    owner,
    linkedIssueKeys: validated.linkedIssueKeys ?? [],
    linkedPageIds: validated.linkedPageIds ?? [],
    tags: validated.tags ?? [],
    createdAt: now,
    updatedAt: now,
    dataMode: hasLiveAtlassianContext(ctx) ? 'live' : 'demo',
    source: {
      type: 'decision_record',
      id,
      title: `${id}: ${validated.title}`,
      excerpt: validated.rationale.slice(0, 140),
    },
  };

  await saveDecision(record);
  await recordAuditEntry({
    action: 'log_engineering_decision',
    actor: owner,
    target: id,
    status: 'success',
    detail: `Logged "${record.title}" (${record.status})`,
  });

  const conflictsDetected = detectProposedChangeConflicts(
    `${record.title} ${record.rationale}`,
    existing
  );

  return { decision: record, conflictsDetected };
}

export async function createMitigationTask(
  rawInput: Record<string, unknown>,
  ctx: ExecutionContext
): Promise<{ key: string; id: string; url: string; simulated: boolean }> {
  const settings = await getSettings();
  const validated = validateCreateMitigationInput(rawInput);

  try {
    assertWriteAuthorized({
      allowRovoWriteActions: settings.allowRovoWriteActions,
      authorizedProjects: settings.authorizedWriteProjects,
      targetProjectKey: validated.projectKey,
      hasUserContext: Boolean(ctx.accountId || !hasLiveAtlassianContext(ctx)),
    });
  } catch (err) {
    await recordAuditEntry({
      action: 'create_mitigation_task',
      actor: ctx.accountId ?? 'anonymous',
      target: validated.projectKey,
      status: 'denied',
      detail: err instanceof Error ? err.message : 'Authorization failed',
    });
    throw err;
  }

  if (hasLiveAtlassianContext(ctx)) {
    const created = await createJiraMitigationIssue(validated);
    await recordAuditEntry({
      action: 'create_mitigation_task',
      actor: ctx.accountId ?? 'atlassian-user',
      target: created.key,
      status: 'success',
      detail: `Created live Jira task ${created.key}: ${validated.summary}`,
    });
    return { ...created, simulated: false };
  }

  // Local non-Forge demo preview mode
  const simulatedKey = `${validated.projectKey}-${Math.floor(200 + Math.random() * 700)}`;
  await recordAuditEntry({
    action: 'create_mitigation_task',
    actor: 'demo-preview-user',
    target: simulatedKey,
    status: 'success',
    detail: `Preview-mode task ${simulatedKey} (not connected to live Jira): ${validated.summary}`,
  });
  return {
    id: simulatedKey,
    key: simulatedKey,
    url: `https://demo.atlassian.net/browse/${simulatedKey}`,
    simulated: true,
  };
}

export async function getConfluencePageContext(
  rawPageId: string,
  ctx: ExecutionContext
): Promise<{
  page: ConfluenceDocSummary;
  linkedDecisions: DecisionRecord[];
  conflicts: DecisionConflict[];
  linkedIssues: JiraIssueSummary[];
  teamworkGraph: Awaited<ReturnType<typeof fetchTeamworkGraphInsights>>;
  dataMode: DataMode;
}> {
  const pageId = validatePageId(rawPageId);
  const settings = await getSettings();
  const decisions = await listDecisions();

  let page: ConfluenceDocSummary | undefined;
  let dataMode: DataMode = 'demo';

  if (hasLiveAtlassianContext(ctx)) {
    try {
      page = await fetchConfluencePageById(pageId, settings.staleDocThresholdDays);
      dataMode = 'live';
    } catch {
      if (!settings.enableDemoFallback) {
        throw new Error(`Unable to fetch Confluence page ${pageId}.`);
      }
    }
  }

  if (!page) {
    page =
      DEMO_CONFLUENCE_DOCS.find((d) => d.id === pageId) ??
      DEMO_CONFLUENCE_DOCS[0];
    dataMode = 'demo';
  }

  const linkedDecisions = decisions.filter(
    (d) =>
      d.linkedPageIds.includes(page!.id) ||
      d.linkedIssueKeys.some((k) => page!.linkedIssueKeys.includes(k))
  );
  const conflicts = detectDecisionConflicts(linkedDecisions);
  const linkedIssues = DEMO_ISSUES.filter((i) => page!.linkedIssueKeys.includes(i.key));
  const teamworkGraph = await fetchTeamworkGraphInsights({
    accountId: ctx.accountId,
    cloudId: ctx.cloudId,
    confluencePageId: page.id,
    allowDemoFallback: settings.enableDemoFallback,
  });

  return {
    page,
    linkedDecisions,
    conflicts,
    linkedIssues,
    teamworkGraph,
    dataMode,
  };
}

export async function runInAppAgentAssistant(params: {
  prompt: string;
  projectKey?: string;
  issueKey?: string;
  ctx: ExecutionContext;
}): Promise<{
  answer: string;
  toolInvoked: string;
  evidenceSources: EvidenceSource[];
  structuredPayload: unknown;
}> {
  const safePrompt = sanitizeUntrustedText(params.prompt, 800);
  const lower = safePrompt.toLowerCase();
  const issueMatch = safePrompt.match(/\b([A-Z][A-Z0-9_]{1,14}-\d{1,7})\b/i);
  const resolvedIssueKey = issueMatch
    ? issueMatch[1].toUpperCase()
    : params.issueKey;
  const resolvedProjectKey = params.projectKey || DEMO_PROJECT_KEY;

  if (
    lower.includes('decision') ||
    lower.includes('why') ||
    lower.includes('conflict') ||
    lower.includes('adr')
  ) {
    const res = await findRelatedDecisionsContext({
      query: resolvedIssueKey || safePrompt,
      proposedChange: lower.includes('conflict') || lower.includes('redis') || lower.includes('sync')
        ? safePrompt
        : undefined,
    });
    const summaryLines = [
      `Tool executed: find_related_decisions (matched ${res.decisions.length} decision(s), ${res.conflicts.length} conflict(s)).`,
      ...res.decisions.slice(0, 3).map(
        (d) => `- ${d.id} [${d.status.toUpperCase()}] (${d.owner}): ${d.title} — ${d.rationale}`
      ),
      ...res.conflicts.map(
        (c) => `- CONFLICT [${c.severity.toUpperCase()}]: ${c.reason}`
      ),
    ];
    return {
      answer: summaryLines.join('\n'),
      toolInvoked: 'find_related_decisions',
      evidenceSources: res.sources,
      structuredPayload: res,
    };
  }

  if (lower.includes('depend') || lower.includes('blocker') && resolvedIssueKey) {
    const res = await explainDependenciesContext(
      resolvedIssueKey || resolvedProjectKey,
      params.ctx
    );
    return {
      answer: `Tool executed: explain_dependencies.\n${res.dependencies.summary}\nUpstream blockers: ${
        res.dependencies.upstreamBlockers.map((b) => `${b.key} (${b.status})`).join(', ') || 'None'
      }\nDownstream dependents: ${
        res.dependencies.downstreamDependents.map((d) => `${d.key} (${d.status})`).join(', ') || 'None'
      }`,
      toolInvoked: 'explain_dependencies',
      evidenceSources: res.dependencies.sources,
      structuredPayload: res,
    };
  }

  if (resolvedIssueKey && (lower.includes('investigate') || lower.includes('issue') || lower.includes('context') || issueMatch)) {
    const res = await investigateIssueContext(resolvedIssueKey, params.ctx);
    return {
      answer: `Tool executed: investigate_issue_context for ${res.issue.key}.\n${res.whyThisMatters}\nTop Risks: ${
        res.risks.map((r) => `[${r.severity.toUpperCase()}] ${r.title}`).join('; ') || 'None detected'
      }`,
      toolInvoked: 'investigate_issue_context',
      evidenceSources: res.sources,
      structuredPayload: res,
    };
  }

  if (lower.includes('report') || lower.includes('executive') || lower.includes('summary')) {
    const res = await generateDeliveryReportContext(resolvedProjectKey, params.ctx);
    return {
      answer: `Tool executed: generate_delivery_report.\n${res.executiveSummary}\nTop Recommended Actions:\n${res.recommendedActions
        .slice(0, 4)
        .map((a) => `- ${a}`)
        .join('\n')}`,
      toolInvoked: 'generate_delivery_report',
      evidenceSources: res.sources,
      structuredPayload: res,
    };
  }

  const riskReport = await getProjectIntelligence(resolvedProjectKey, params.ctx);
  return {
    answer: `Tool executed: analyze_project_risk for ${riskReport.projectKey}.\nDelivery Confidence: ${riskReport.confidence.score}/100 (${riskReport.confidence.band}).\n${riskReport.confidence.methodologySummary}\nTop findings:\n${riskReport.risks
      .slice(0, 4)
      .map((r) => `- [${r.severity.toUpperCase()}] ${r.title}: ${r.recommendedAction}`)
      .join('\n')}`,
    toolInvoked: 'analyze_project_risk',
    evidenceSources: riskReport.risks.flatMap((r) => r.sources),
    structuredPayload: {
      confidence: riskReport.confidence,
      risks: riskReport.risks,
    },
  };
}
