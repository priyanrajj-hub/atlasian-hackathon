import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockRequestTeamworkGraph = vi.fn();

vi.mock('@forge/api', () => {
  const apiClient = {
    asUser: () => ({
      requestJira: vi.fn(),
      requestConfluence: vi.fn(),
      requestTeamworkGraph: mockRequestTeamworkGraph,
    }),
  };
  return {
    default: apiClient,
    route: (strings: TemplateStringsArray, ...values: unknown[]) =>
      strings.reduce((acc, s, idx) => acc + s + (values[idx] ?? ''), ''),
  };
});

import {
  analyzeProjectRiskAction,
  createMitigationTaskAction,
  explainDependenciesAction,
  findRelatedDecisionsAction,
  generateDeliveryReportAction,
  investigateIssueAction,
  logDecisionAction,
} from '../src/index';
import {
  generateDeliveryReportContext,
  getProjectIntelligence,
  investigateIssueContext,
} from '../src/services/intelligenceOrchestrator';
import { clearMemoryStoreForTests, saveSettings } from '../src/services/storageService';
import { fetchTeamworkGraphInsights } from '../src/services/teamworkGraphService';

describe('orchestrator, Rovo actions, MCP tools & Teamwork Graph', () => {
  beforeEach(() => {
    clearMemoryStoreForTests();
    mockRequestTeamworkGraph.mockReset();
  });

  it('investigates issue context and generates project intelligence & delivery report', async () => {
    const issueCtx = await investigateIssueContext('SHIP-101', {});
    expect(issueCtx.issue.key).toBe('SHIP-101');
    expect(issueCtx.dataMode).toBe('demo');
    expect(issueCtx.whyThisMatters).toContain('SHIP-101');
    expect(issueCtx.relatedDecisions.some((d) => d.id === 'DEC-002')).toBe(true);
    expect(issueCtx.sources.length).toBeGreaterThan(0);

    const projIntel = await getProjectIntelligence('SHIP', {});
    expect(projIntel.issues.length).toBe(8);
    expect(projIntel.confidence.score).toBeLessThan(100);

    const report = await generateDeliveryReportContext('SHIP', {});
    expect(report.executiveSummary).toContain('SHIP');
    expect(report.topRisks.length).toBeGreaterThan(0);
  });

  it('executes all read-only Rovo/MCP action handlers cleanly', async () => {
    const r1 = await investigateIssueAction({ issueKey: 'SHIP-101' });
    expect(r1.ok).toBe(true);

    const r2 = await analyzeProjectRiskAction({ projectKey: 'SHIP' });
    expect(r2.ok).toBe(true);

    const r3 = await findRelatedDecisionsAction({
      query: 'jwt',
      proposedChange: 'use stateful redis session store',
    });
    expect(r3.ok).toBe(true);
    if ('conflicts' in r3) {
      expect(r3.conflicts.length).toBeGreaterThanOrEqual(1);
    } else {
      throw new Error('Expected conflicts on findRelatedDecisionsAction success response');
    }

    const r4 = await explainDependenciesAction({ targetKey: 'SHIP-102' });
    expect(r4.ok).toBe(true);

    const r5 = await generateDeliveryReportAction({ projectKey: 'SHIP' });
    expect(r5.ok).toBe(true);

    const bad = await investigateIssueAction({ issueKey: 'INVALID' });
    expect(bad.ok).toBe(false);
  });

  it('enforces permission guard on Rovo write actions until enabled in settings', async () => {
    const deniedDecision = await logDecisionAction(
      {
        title: 'Adopt strict schema validation',
        rationale: 'Prevents malformed payloads from entering Forge storage.',
        issueKey: 'SHIP-108',
      },
      { accountId: 'user-123' }
    );
    expect(deniedDecision.ok).toBe(false);

    const deniedTask = await createMitigationTaskAction(
      {
        projectKey: 'SHIP',
        summary: 'Resolve stale runbook',
        rationale: 'Confluence doc 88002 is 142 days old.',
      },
      { accountId: 'user-123' }
    );
    expect(deniedTask.ok).toBe(false);

    await saveSettings({ allowRovoWriteActions: true, authorizedWriteProjects: ['SHIP'] });

    const allowedDecision = await logDecisionAction(
      {
        title: 'Adopt strict schema validation',
        rationale: 'Prevents malformed payloads from entering Forge storage.',
        issueKey: 'SHIP-108',
      },
      { accountId: 'user-123' }
    );
    expect(allowedDecision.ok).toBe(true);

    const allowedTask = await createMitigationTaskAction(
      {
        projectKey: 'SHIP',
        summary: 'Resolve stale runbook',
        rationale: 'Confluence doc 88002 is 142 days old.',
      },
      { accountId: 'user-123' }
    );
    expect(allowedTask.ok).toBe(true);
  });

  it('queries Teamwork Graph curated GraphQL API and handles partial failures gracefully', async () => {
    mockRequestTeamworkGraph.mockImplementation(async (query: string) => {
      if (query.includes('atlassianUserAssignedJiraWorkItems')) {
        return {
          ok: true,
          json: async () => ({
            data: {
              atlassianUserAssignedJiraWorkItems: {
                edges: [{ node: { id: 'ari:jira:1', title: 'ENG-42: Live Graph Item', status: { name: 'In Progress' } } }],
              },
            },
          }),
        };
      }
      if (query.includes('atlassianUserPullRequests')) {
        return { ok: false, status: 403, json: async () => ({}) };
      }
      return {
        ok: true,
        json: async () => ({ data: {} }),
      };
    });

    const twg = await fetchTeamworkGraphInsights({
      accountId: '712020:abc',
      allowDemoFallback: false,
    });
    expect(twg.available).toBe(true);
    expect(twg.mode).toBe('live');
    expect(twg.curatedQueriesUsed).toContain('atlassianUserAssignedJiraWorkItems');
    expect(twg.assignedWorkItems[0].title).toBe('ENG-42: Live Graph Item');
  });
});
