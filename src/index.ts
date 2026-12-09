import Resolver from '@forge/resolver';
import {
  createMitigationTask,
  explainDependenciesContext,
  findRelatedDecisionsContext,
  generateDeliveryReportContext,
  getConfluencePageContext,
  getProjectIntelligence,
  investigateIssueContext,
  listAvailableProjects,
  logEngineeringDecision,
  runInAppAgentAssistant,
  type ExecutionContext,
} from './services/intelligenceOrchestrator';
import {
  getSettings,
  listAuditEntries,
  listDecisions,
  saveDecision,
  saveSettings,
  seedDemoWorkspaceDecisions,
} from './services/storageService';
import { toSafeErrorMessage, validateIssueKey } from './utils/security';

const resolver = new Resolver();

interface ForgeExtensionContext {
  type?: string;
  issue?: { key?: string };
  project?: { key?: string };
  content?: { id?: string | number };
}

interface ForgeRequestContext {
  accountId?: string;
  cloudId?: string;
  displayName?: string;
  installContext?: string;
  moduleKey?: string;
  extension?: ForgeExtensionContext;
}

function extractExecutionContext(req: { context?: ForgeRequestContext }): ExecutionContext {
  const rawCtx = req?.context ?? {};
  return {
    accountId: typeof rawCtx.accountId === 'string' ? rawCtx.accountId : undefined,
    cloudId: typeof rawCtx.cloudId === 'string' ? rawCtx.cloudId : undefined,
    displayName: typeof rawCtx.displayName === 'string' ? rawCtx.displayName : undefined,
    isForgeRuntime: Boolean(rawCtx.cloudId || rawCtx.installContext || process.env.FORGE_APP_ID),
  };
}

resolver.define('getBootContext', async (req) => {
  const ctx = extractExecutionContext(req);
  const rawCtx = (req?.context ?? {}) as ForgeRequestContext;
  const extension = rawCtx.extension ?? {};
  return {
    moduleKey: extension.type ?? rawCtx.moduleKey ?? 'jira:globalPage',
    issueKey: extension.issue?.key ?? undefined,
    projectKey: extension.project?.key ?? undefined,
    confluencePageId: extension.content?.id ? String(extension.content.id) : undefined,
    cloudId: ctx.cloudId ?? null,
    accountId: ctx.accountId ?? null,
  };
});

resolver.define('getProjects', async (req) => {
  try {
    return await listAvailableProjects(extractExecutionContext(req));
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('getProjectIntelligence', async (req) => {
  try {
    const payload = (req.payload ?? {}) as { projectKey?: string };
    return await getProjectIntelligence(payload.projectKey, extractExecutionContext(req));
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('investigateIssue', async (req) => {
  try {
    const payload = (req.payload ?? {}) as { issueKey?: string };
    const ctx = extractExecutionContext(req);
    const contextIssueKey = (req.context as ForgeRequestContext | undefined)?.extension?.issue?.key;
    const key = payload.issueKey || contextIssueKey || 'SHIP-101';
    return await investigateIssueContext(key, ctx);
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('searchDecisions', async (req) => {
  try {
    const payload = (req.payload ?? {}) as { query?: string; proposedChange?: string };
    if (!payload.query || !payload.query.trim()) {
      const all = await listDecisions();
      return { query: '', decisions: all, conflicts: [], sources: all.map((d) => d.source) };
    }
    return await findRelatedDecisionsContext({
      query: payload.query,
      proposedChange: payload.proposedChange,
    });
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('createDecision', async (req) => {
  try {
    const payload = (req.payload ?? {}) as Record<string, unknown>;
    return await logEngineeringDecision(payload, extractExecutionContext(req), {
      enforceRovoWriteGuard: false,
    });
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('updateDecisionStatus', async (req) => {
  try {
    const payload = (req.payload ?? {}) as { id?: string; status?: string };
    const all = await listDecisions();
    const target = all.find((d) => d.id === payload.id);
    if (!target) {
      return { error: `Decision "${payload.id}" not found.` };
    }
    const allowed = new Set(['accepted', 'proposed', 'superseded', 'conflicting']);
    if (!payload.status || !allowed.has(payload.status)) {
      return { error: 'Invalid decision status.' };
    }
    const updated = {
      ...target,
      status: payload.status as typeof target.status,
      updatedAt: new Date().toISOString(),
    };
    await saveDecision(updated);
    return { decision: updated };
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('explainDependencies', async (req) => {
  try {
    const payload = (req.payload ?? {}) as { targetKey?: string };
    return await explainDependenciesContext(
      payload.targetKey || 'SHIP',
      extractExecutionContext(req)
    );
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('generateReport', async (req) => {
  try {
    const payload = (req.payload ?? {}) as { projectKey?: string };
    return await generateDeliveryReportContext(payload.projectKey, extractExecutionContext(req));
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('getConfluencePageContext', async (req) => {
  try {
    const payload = (req.payload ?? {}) as { pageId?: string };
    const rawCtx = (req.context ?? {}) as ForgeRequestContext;
    const pageId = payload.pageId || String(rawCtx.extension?.content?.id ?? '88001');
    return await getConfluencePageContext(pageId, extractExecutionContext(req));
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('getSettings', async () => {
  try {
    const [settings, auditLogs] = await Promise.all([getSettings(), listAuditEntries(25)]);
    return { settings, auditLogs };
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('saveSettings', async (req) => {
  try {
    const payload = (req.payload ?? {}) as Record<string, unknown>;
    const settings = await saveSettings(payload);
    return { settings };
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('seedDemoWorkspace', async () => {
  try {
    const seededCount = await seedDemoWorkspaceDecisions(true);
    return { seededCount };
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('createMitigationTask', async (req) => {
  try {
    const payload = (req.payload ?? {}) as Record<string, unknown>;
    return await createMitigationTask(payload, extractExecutionContext(req));
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

resolver.define('askAgentAssistant', async (req) => {
  try {
    const payload = (req.payload ?? {}) as {
      prompt?: string;
      projectKey?: string;
      issueKey?: string;
    };
    if (!payload.prompt || !payload.prompt.trim()) {
      return { error: 'Please enter an engineering question.' };
    }
    if (payload.issueKey) {
      validateIssueKey(payload.issueKey);
    }
    return await runInAppAgentAssistant({
      prompt: payload.prompt,
      projectKey: payload.projectKey,
      issueKey: payload.issueKey,
      ctx: extractExecutionContext(req),
    });
  } catch (err) {
    return { error: toSafeErrorMessage(err) };
  }
});

export const handler = resolver.getDefinitions();

// Rovo Agent & MCP Action Handlers
function extractActionContext(context?: ForgeRequestContext): ExecutionContext {
  return {
    accountId: typeof context?.accountId === 'string' ? context.accountId : undefined,
    cloudId: typeof context?.cloudId === 'string' ? context.cloudId : undefined,
    isForgeRuntime: Boolean(context?.cloudId || process.env.FORGE_APP_ID),
  };
}

export async function investigateIssueAction(
  payload: Record<string, unknown>,
  context?: ForgeRequestContext
) {
  try {
    const issueKey = String(payload?.issueKey ?? '');
    const report = await investigateIssueContext(issueKey, extractActionContext(context));
    return {
      ok: true,
      issueKey: report.issue.key,
      summary: report.issue.summary,
      status: report.issue.status,
      priority: report.issue.priority,
      whyThisMatters: report.whyThisMatters,
      relatedDecisions: report.relatedDecisions.map((d) => ({
        id: d.id,
        title: d.title,
        status: d.status,
        owner: d.owner,
        rationale: d.rationale,
      })),
      decisionConflicts: report.decisionConflicts.map((c) => ({
        id: c.id,
        severity: c.severity,
        reason: c.reason,
      })),
      relevantDocs: report.relevantDocs.map((doc) => ({
        id: doc.id,
        title: doc.title,
        isStale: doc.isStale,
        ageDays: doc.ageDays,
        url: doc.url,
      })),
      dependencies: {
        upstreamBlockers: report.dependencies.upstreamBlockers.map((b) => `${b.key} (${b.status})`),
        downstreamDependents: report.dependencies.downstreamDependents.map(
          (d) => `${d.key} (${d.status})`
        ),
      },
      teamworkGraphMode: report.teamworkGraph.mode,
      recommendedActions: report.recommendedActions,
      sources: report.sources,
    };
  } catch (err) {
    return { ok: false, error: toSafeErrorMessage(err) };
  }
}

export async function analyzeProjectRiskAction(
  payload: Record<string, unknown>,
  context?: ForgeRequestContext
) {
  try {
    const projectKey = typeof payload?.projectKey === 'string' ? payload.projectKey : undefined;
    const report = await getProjectIntelligence(projectKey, extractActionContext(context));
    return {
      ok: true,
      projectKey: report.projectKey,
      dataMode: report.dataMode,
      deliveryConfidence: report.confidence,
      risks: report.risks.map((r) => ({
        id: r.id,
        category: r.category,
        severity: r.severity,
        title: r.title,
        evidence: r.evidence,
        recommendedAction: r.recommendedAction,
        sources: r.sources,
      })),
      recommendedActions: report.recommendedActions,
    };
  } catch (err) {
    return { ok: false, error: toSafeErrorMessage(err) };
  }
}

export async function findRelatedDecisionsAction(payload: Record<string, unknown>) {
  try {
    const query = String(payload?.query ?? '');
    const proposedChange =
      typeof payload?.proposedChange === 'string' ? payload.proposedChange : undefined;
    const result = await findRelatedDecisionsContext({ query, proposedChange });
    return {
      ok: true,
      ...result,
    };
  } catch (err) {
    return { ok: false, error: toSafeErrorMessage(err) };
  }
}

export async function explainDependenciesAction(
  payload: Record<string, unknown>,
  context?: ForgeRequestContext
) {
  try {
    const targetKey = String(payload?.targetKey ?? '');
    const result = await explainDependenciesContext(targetKey, extractActionContext(context));
    return {
      ok: true,
      ...result,
    };
  } catch (err) {
    return { ok: false, error: toSafeErrorMessage(err) };
  }
}

export async function generateDeliveryReportAction(
  payload: Record<string, unknown>,
  context?: ForgeRequestContext
) {
  try {
    const projectKey = typeof payload?.projectKey === 'string' ? payload.projectKey : undefined;
    const report = await generateDeliveryReportContext(projectKey, extractActionContext(context));
    return {
      ok: true,
      ...report,
    };
  } catch (err) {
    return { ok: false, error: toSafeErrorMessage(err) };
  }
}

export async function logDecisionAction(
  payload: Record<string, unknown>,
  context?: ForgeRequestContext
) {
  try {
    const result = await logEngineeringDecision(payload, extractActionContext(context), {
      enforceRovoWriteGuard: true,
    });
    return {
      ok: true,
      decision: result.decision,
      conflictsDetected: result.conflictsDetected,
    };
  } catch (err) {
    return { ok: false, error: toSafeErrorMessage(err) };
  }
}

export async function createMitigationTaskAction(
  payload: Record<string, unknown>,
  context?: ForgeRequestContext
) {
  try {
    const result = await createMitigationTask(payload, extractActionContext(context));
    return {
      ok: true,
      ...result,
    };
  } catch (err) {
    return { ok: false, error: toSafeErrorMessage(err) };
  }
}
