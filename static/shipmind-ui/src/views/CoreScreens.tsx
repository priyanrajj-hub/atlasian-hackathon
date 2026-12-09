import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  GitCommit,
  Plus,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { callResolver } from '../api/bridgeClient';
import { ConfidenceGauge } from '../components/ConfidenceGauge';
import { DependencyGraphSvg } from '../components/DependencyGraphSvg';
import { SourcePills } from '../components/SourcePills';
import { SeverityLozenge, StatusLozenge } from '../components/StatusLozenge';
import type {
  DecisionConflict,
  DecisionRecord,
  IssueContextReport,
  ProjectIntelligenceReport,
  ScreenId,
} from '../types';

export function OverviewDashboardScreen({
  intel,
  onNavigate,
  onInvestigateIssue,
}: {
  intel: ProjectIntelligenceReport;
  onNavigate: (screen: ScreenId) => void;
  onInvestigateIssue: (issueKey: string) => void;
}) {
  const { confidence, risks, decisionConflicts, recommendedActions } = intel;
  const criticalRisks = risks.filter((r) => r.severity === 'critical' || r.severity === 'high');

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Executive Delivery Overview</h1>
          <p className="page-description">
            Collective engineering intelligence across Jira issues, Confluence ADRs, Decision Memory, and Teamwork Graph for <strong>{intel.projectName}</strong>.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('reports')}>
            View Executive Report
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('agent')}>
            Ask Rovo Agent
          </button>
        </div>
      </div>

      <div className="grid-4">
        <div className="card">
          <div className="metric-label">Delivery Confidence</div>
          <div className="metric-value">{confidence.score}/100</div>
          <div style={{ marginTop: 8 }}>
            <StatusLozenge status={confidence.band} />
          </div>
        </div>
        <div className="card">
          <div className="metric-label">Open Blockers</div>
          <div className="metric-value" style={{ color: confidence.metrics.openBlockers > 0 ? '#AE2E24' : '#216E4E' }}>
            {confidence.metrics.openBlockers}
          </div>
          <div style={{ fontSize: 12, color: '#626F86', marginTop: 6 }}>
            {confidence.metrics.dependencyRisks} dependency risks tracked
          </div>
        </div>
        <div className="card">
          <div className="metric-label">Decision Conflicts</div>
          <div className="metric-value" style={{ color: decisionConflicts.length > 0 ? '#974F0C' : '#216E4E' }}>
            {decisionConflicts.length}
          </div>
          <div style={{ fontSize: 12, color: '#626F86', marginTop: 6 }}>
            Across {intel.decisions.length} recorded decisions
          </div>
        </div>
        <div className="card">
          <div className="metric-label">Stale Confluence Docs</div>
          <div className="metric-value" style={{ color: confidence.metrics.staleDocsCount > 0 ? '#974F0C' : '#216E4E' }}>
            {confidence.metrics.staleDocsCount}
          </div>
          <div style={{ fontSize: 12, color: '#626F86', marginTop: 6 }}>
            Out of {intel.docs.length} linked specs & runbooks
          </div>
        </div>
      </div>

      <ConfidenceGauge confidence={confidence} />

      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <span>Priority Engineering Risks ({criticalRisks.length})</span>
            <button type="button" className="btn btn-subtle btn-sm" onClick={() => onNavigate('risks')}>
              All Risks <ArrowRight size={13} />
            </button>
          </div>
          {criticalRisks.length === 0 ? (
            <p style={{ color: '#626F86', margin: 0 }}>No critical or high risks detected.</p>
          ) : (
            <div className="stack-sm">
              {criticalRisks.slice(0, 4).map((risk) => (
                <div key={risk.id} style={{ padding: 10, border: '1px solid #DFE1E6', borderRadius: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: 13.5 }}>{risk.title}</strong>
                    <SeverityLozenge severity={risk.severity} />
                  </div>
                  <p style={{ margin: '6px 0 4px', fontSize: 12.5, color: '#44546F' }}>{risk.explanation}</p>
                  <SourcePills sources={risk.sources} onSelectIssue={onInvestigateIssue} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span>Recommended Next Actions</span>
            <button type="button" className="btn btn-subtle btn-sm" onClick={() => onNavigate('decisions')}>
              Decision Memory <ArrowRight size={13} />
            </button>
          </div>
          <div className="stack-sm">
            {recommendedActions.map((act) => (
              <div key={act.id} style={{ padding: 10, border: '1px solid #DFE1E6', borderRadius: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong style={{ fontSize: 13 }}>{act.title}</strong>
                  <SeverityLozenge severity={act.priority} />
                </div>
                <p style={{ margin: '4px 0 6px', fontSize: 12.5, color: '#44546F' }}>{act.rationale}</p>
                {act.targetIssueKey && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onInvestigateIssue(act.targetIssueKey!)}
                  >
                    Investigate {act.targetIssueKey}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProjectIntelligenceScreen({
  intel,
  onInvestigateIssue,
}: {
  intel: ProjectIntelligenceReport;
  onInvestigateIssue: (issueKey: string) => void;
}) {
  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Project Intelligence — {intel.projectKey}</h1>
          <p className="page-description">
            Unified view of active Jira work items, Confluence documentation freshness, and Teamwork Graph organizational context.
          </p>
        </div>
        <span className="lozenge lozenge-discovery">
          Teamwork Graph: {intel.teamworkGraph.mode.toUpperCase()}
        </span>
      </div>

      <div className="card">
        <div className="card-title">Teamwork Graph Context Discovery</div>
        <p style={{ margin: '0 0 10px', color: '#44546F', fontSize: 13 }}>
          {intel.teamworkGraph.statusMessage}
        </p>
        <div className="grid-3">
          <div>
            <div className="metric-label">Curated Queries Active</div>
            <div className="stack-sm">
              {intel.teamworkGraph.curatedQueriesUsed.map((q) => (
                <code key={q} style={{ fontSize: 11.5, background: '#F1F2F4', padding: '4px 8px', borderRadius: 4 }}>
                  {q}
                </code>
              ))}
            </div>
          </div>
          <div>
            <div className="metric-label">Teams & Contributors</div>
            <div className="stack-sm">
              {intel.teamworkGraph.teams.map((t) => (
                <div key={t.id} style={{ fontSize: 13 }}>• {t.name}</div>
              ))}
              {intel.teamworkGraph.pageContributors.map((c) => (
                <div key={c.id} style={{ fontSize: 12.5, color: '#44546F' }}>Contributor: {c.name}</div>
              ))}
            </div>
          </div>
          <div>
            <div className="metric-label">Connected PRs & Pages</div>
            <div className="stack-sm">
              {intel.teamworkGraph.pullRequests.map((pr) => (
                <div key={pr.id} style={{ fontSize: 12.5 }}>
                  <strong>{pr.status ?? 'PR'}:</strong> {pr.title}
                </div>
              ))}
              {intel.teamworkGraph.recentlyViewed.map((rv) => (
                <div key={rv.id} style={{ fontSize: 12.5, color: '#44546F' }}>
                  Recent: {rv.title}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Jira Work Items ({intel.issues.length})</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Key</th>
                <th>Summary</th>
                <th>Status</th>
                <th>Priority</th>
                <th>Owner</th>
                <th>Links</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {intel.issues.map((issue) => (
                <tr key={issue.key}>
                  <td><strong className="mono">{issue.key}</strong></td>
                  <td>{issue.summary}</td>
                  <td><StatusLozenge status={issue.status} /></td>
                  <td>{issue.priority}</td>
                  <td>{issue.assignee ?? <span className="lozenge lozenge-warning">Unassigned</span>}</td>
                  <td>{issue.links.length}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onInvestigateIssue(issue.key)}
                    >
                      Investigate
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Confluence Documentation Freshness ({intel.docs.length})</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Space</th>
                <th>Author</th>
                <th>Age</th>
                <th>Freshness</th>
                <th>Linked Issues</th>
              </tr>
            </thead>
            <tbody>
              {intel.docs.map((doc) => (
                <tr key={doc.id}>
                  <td>
                    <strong>{doc.title}</strong>
                    <div style={{ fontSize: 12, color: '#626F86', marginTop: 2 }}>{doc.excerpt}</div>
                  </td>
                  <td>{doc.spaceKey}</td>
                  <td>{doc.author}</td>
                  <td>{doc.ageDays}d</td>
                  <td>
                    {doc.isStale ? (
                      <span className="lozenge lozenge-warning">Stale</span>
                    ) : (
                      <span className="lozenge lozenge-success">Fresh</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {doc.linkedIssueKeys.map((k) => (
                        <button
                          key={k}
                          type="button"
                          className="source-pill"
                          onClick={() => onInvestigateIssue(k)}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function IssueInvestigationScreen({
  initialIssueKey,
  availableIssues,
  onSelectIssueKey,
}: {
  initialIssueKey: string;
  availableIssues: Array<{ key: string; summary: string }>;
  onSelectIssueKey: (key: string) => void;
}) {
  const [queryKey, setQueryKey] = useState(initialIssueKey);
  const [report, setReport] = useState<IssueContextReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function investigate(key: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await callResolver<IssueContextReport>('investigateIssue', { issueKey: key });
      setReport(res);
      onSelectIssueKey(key);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Investigation failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setQueryKey(initialIssueKey);
    void investigate(initialIssueKey);
  }, [initialIssueKey]);

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Issue Context Investigation</h1>
          <p className="page-description">
            Inspect full Jira context, Confluence architecture specs, Decision Memory, dependency blast radius, and Teamwork Graph links.
          </p>
        </div>
      </div>

      <form
        className="card"
        style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}
        onSubmit={(e) => {
          e.preventDefault();
          void investigate(queryKey);
        }}
      >
        <div style={{ flex: 1, minWidth: 220 }}>
          <input
            className="input"
            value={queryKey}
            onChange={(e) => setQueryKey(e.target.value.toUpperCase())}
            placeholder="Enter Jira Issue Key (e.g., SHIP-101)"
            aria-label="Jira Issue Key"
          />
        </div>
        <select
          className="select"
          style={{ width: 280 }}
          value={queryKey}
          onChange={(e) => {
            setQueryKey(e.target.value);
            void investigate(e.target.value);
          }}
          aria-label="Quick select issue"
        >
          {availableIssues.map((i) => (
            <option key={i.key} value={i.key}>
              {i.key} — {i.summary.slice(0, 42)}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          <Search size={14} /> {loading ? 'Investigating...' : 'Investigate Issue'}
        </button>
      </form>

      {error && (
        <div className="banner banner-danger">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void investigate(queryKey)}>
            Retry
          </button>
        </div>
      )}

      {loading && !report && <div className="card">Retrieving Atlassian context for {queryKey}...</div>}

      {report && (
        <>
          <div className="card">
            <div className="card-title">
              <span>
                <span className="mono" style={{ color: '#0C66E4' }}>{report.issue.key}</span> — {report.issue.summary}
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <StatusLozenge status={report.issue.status} />
                <span className="lozenge lozenge-neutral">{report.issue.priority}</span>
              </div>
            </div>
            <p style={{ margin: '0 0 10px', color: '#44546F' }}>{report.issue.description}</p>
            <div style={{ fontSize: 12.5, color: '#626F86', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <span><strong>Owner:</strong> {report.issue.assignee ?? 'Unassigned'}</span>
              <span><strong>Reporter:</strong> {report.issue.reporter ?? 'Unknown'}</span>
              <span><strong>Components:</strong> {report.issue.components.join(', ') || 'None'}</span>
              <span><strong>Labels:</strong> {report.issue.labels.join(', ') || 'None'}</span>
            </div>
          </div>

          <div className="banner banner-info">
            <div>
              <strong>Why This Task Matters (Evidence-Backed)</strong>
              <div style={{ marginTop: 4 }}>{report.whyThisMatters}</div>
              <SourcePills sources={report.sources} onSelectIssue={(k) => void investigate(k)} />
            </div>
          </div>

          {report.decisionConflicts.length > 0 && (
            <div className="banner banner-danger">
              <div>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <AlertTriangle size={15} /> Active Decision Conflicts ({report.decisionConflicts.length})
                </strong>
                {report.decisionConflicts.map((c) => (
                  <div key={c.id} style={{ marginTop: 4 }}>{c.reason}</div>
                ))}
              </div>
            </div>
          )}

          <div className="grid-2">
            <div className="card">
              <div className="card-title">
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <GitCommit size={15} /> Technical Decisions ({report.relatedDecisions.length})
                </span>
              </div>
              {report.relatedDecisions.length === 0 ? (
                <p style={{ color: '#626F86', margin: 0 }}>No technical decisions linked yet.</p>
              ) : (
                <div className="stack-sm">
                  {report.relatedDecisions.map((d) => (
                    <div key={d.id} style={{ paddingBottom: 8, borderBottom: '1px solid #DFE1E6' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong>{d.id}: {d.title}</strong>
                        <StatusLozenge status={d.status} />
                      </div>
                      <p style={{ margin: '4px 0', fontSize: 12.5, color: '#44546F' }}>{d.rationale}</p>
                      <div style={{ fontSize: 11.5, color: '#626F86' }}>Owner: {d.owner} · {d.impactArea}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title">
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <FileText size={15} /> Confluence Docs & Risks
                </span>
              </div>
              <div className="stack-sm">
                {report.relevantDocs.map((doc) => (
                  <div key={doc.id} style={{ paddingBottom: 8, borderBottom: '1px solid #DFE1E6' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <strong>{doc.title}</strong>
                      {doc.isStale ? (
                        <span className="lozenge lozenge-warning">Stale ({doc.ageDays}d)</span>
                      ) : (
                        <span className="lozenge lozenge-success">Fresh</span>
                      )}
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#44546F' }}>{doc.excerpt}</p>
                  </div>
                ))}
                {report.risks.map((r) => (
                  <div key={r.id} style={{ padding: 8, background: '#FAFBFD', border: '1px solid #DFE1E6', borderRadius: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <strong style={{ fontSize: 12.5 }}>{r.title}</strong>
                      <SeverityLozenge severity={r.severity} />
                    </div>
                    <div style={{ fontSize: 12, color: '#44546F', marginTop: 3 }}>{r.recommendedAction}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">Issue Dependency Topology</div>
            <p style={{ margin: '0 0 10px', color: '#44546F', fontSize: 13 }}>{report.dependencies.summary}</p>
            <DependencyGraphSvg
              analysis={report.dependencies}
              onSelectIssue={(k) => void investigate(k)}
            />
          </div>
        </>
      )}
    </div>
  );
}

export function RiskAnalysisScreen({
  intel,
  onInvestigateIssue,
  onRefresh,
}: {
  intel: ProjectIntelligenceReport;
  onInvestigateIssue: (issueKey: string) => void;
  onRefresh: () => Promise<void>;
}) {
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'danger'; text: string } | null>(null);

  const filtered = intel.risks.filter((r) => {
    if (severityFilter !== 'all' && r.severity !== severityFilter) return false;
    if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
    return true;
  });

  async function handleCreateMitigation(riskId: string, summary: string, rationale: string) {
    setCreatingId(riskId);
    setActionFeedback(null);
    try {
      const res = await callResolver<{ key: string; simulated: boolean }>('createMitigationTask', {
        projectKey: intel.projectKey,
        summary: `[SHIPMIND Mitigation] ${summary}`.slice(0, 180),
        rationale,
      });
      setActionFeedback({
        type: 'success',
        text: `Mitigation task ${res.key} created${res.simulated ? ' (preview simulation mode)' : ' in Jira'}.`,
      });
      await onRefresh();
    } catch (err) {
      setActionFeedback({
        type: 'danger',
        text: err instanceof Error ? err.message : 'Unable to create mitigation task',
      });
    } finally {
      setCreatingId(null);
    }
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Engineering Risk Intelligence</h1>
          <p className="page-description">
            Evidence-backed blockers, missing dependencies, decision conflicts, stale docs, and ownership gaps.
          </p>
        </div>
      </div>

      {actionFeedback && (
        <div className={`banner banner-${actionFeedback.type}`}>
          <span>{actionFeedback.text}</span>
        </div>
      )}

      <div className="card" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <label style={{ fontSize: 13, fontWeight: 600 }}>
          Severity:
          <select
            className="select"
            style={{ width: 150, marginLeft: 8 }}
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
        <label style={{ fontSize: 13, fontWeight: 600 }}>
          Category:
          <select
            className="select"
            style={{ width: 210, marginLeft: 8 }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            <option value="blocker">Blockers</option>
            <option value="conflicting_decision">Conflicting Decisions</option>
            <option value="missing_dependency">Missing Dependencies</option>
            <option value="stale_documentation">Stale Documentation</option>
            <option value="ownership_gap">Ownership Gaps</option>
            <option value="unresolved_work">Aging Work</option>
          </select>
        </label>
        <span style={{ marginLeft: 'auto', fontSize: 12.5, color: '#626F86' }}>
          Showing {filtered.length} of {intel.risks.length} findings
        </span>
      </div>

      <div className="stack-sm">
        {filtered.map((risk) => (
          <div key={risk.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldAlert size={16} color={risk.severity === 'critical' ? '#C9372C' : '#E56910'} />
                <strong style={{ fontSize: 15 }}>{risk.title}</strong>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <span className="lozenge lozenge-neutral">{risk.category.replace(/_/g, ' ')}</span>
                <SeverityLozenge severity={risk.severity} />
              </div>
            </div>
            <p style={{ margin: '8px 0 4px', color: '#172B4D' }}>{risk.explanation}</p>
            <div style={{ fontSize: 12.5, color: '#44546F' }}>
              <strong>Evidence:</strong> {risk.evidence}
            </div>
            <div style={{ fontSize: 12.5, color: '#09326C', marginTop: 4 }}>
              <strong>Recommended Action:</strong> {risk.recommendedAction}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              <SourcePills sources={risk.sources} onSelectIssue={onInvestigateIssue} />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={creatingId === risk.id}
                onClick={() =>
                  void handleCreateMitigation(
                    risk.id,
                    risk.title,
                    `${risk.explanation}\nEvidence: ${risk.evidence}\nAction: ${risk.recommendedAction}`
                  )
                }
              >
                {creatingId === risk.id ? 'Creating...' : 'Create Mitigation Task'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DecisionExplorerScreen({
  onRefresh,
}: {
  onRefresh: () => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [proposedChange, setProposedChange] = useState('');
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [conflicts, setConflicts] = useState<DecisionConflict[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [rationale, setRationale] = useState('');
  const [impactArea, setImpactArea] = useState('Authentication & Gateway');
  const [issueKey, setIssueKey] = useState('SHIP-101');
  const [feedback, setFeedback] = useState<string | null>(null);

  async function runSearch(q = query, proposed = proposedChange) {
    setLoading(true);
    setError(null);
    try {
      const res = await callResolver<{
        decisions: DecisionRecord[];
        conflicts: DecisionConflict[];
      }>('searchDecisions', { query: q, proposedChange: proposed });
      setDecisions(res.decisions);
      setConflicts(res.conflicts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to search decisions');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runSearch('', '');
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      const res = await callResolver<{ decision: DecisionRecord; conflictsDetected: DecisionConflict[] }>(
        'createDecision',
        { title, rationale, impactArea, issueKey }
      );
      setTitle('');
      setRationale('');
      setShowCreate(false);
      setFeedback(
        `Saved ${res.decision.id}.${res.conflictsDetected.length > 0 ? ` Detected ${res.conflictsDetected.length} potential conflict(s).` : ''}`
      );
      await runSearch('', '');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create decision');
    }
  }

  async function handleStatusChange(id: string, status: DecisionRecord['status']) {
    try {
      await callResolver('updateDecisionStatus', { id, status });
      await runSearch(query, proposedChange);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update status');
    }
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Decision Memory & Conflict Explorer</h1>
          <p className="page-description">
            Search architectural decisions, inspect why choices were made, and check proposed changes for contradictions before shipping.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowCreate((v) => !v)}>
          <Plus size={14} /> Record Decision
        </button>
      </div>

      {feedback && (
        <div className="banner banner-success">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={15} /> {feedback}
          </span>
        </div>
      )}

      {error && <div className="banner banner-danger">{error}</div>}

      {showCreate && (
        <form className="card stack-sm" onSubmit={(e) => void handleCreate(e)}>
          <div className="card-title">Log New Engineering Decision</div>
          <div className="grid-2">
            <input
              className="input"
              placeholder="Decision Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <input
              className="input"
              placeholder="Impact Area (e.g., Authentication & Gateway)"
              value={impactArea}
              onChange={(e) => setImpactArea(e.target.value)}
            />
          </div>
          <input
            className="input"
            placeholder="Linked Jira Issue Key (e.g., SHIP-101)"
            value={issueKey}
            onChange={(e) => setIssueKey(e.target.value.toUpperCase())}
          />
          <textarea
            className="textarea"
            rows={3}
            placeholder="Rationale, alternatives evaluated, and operational trade-offs..."
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
            required
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary">Save to Decision Memory</button>
            <button type="button" className="btn btn-subtle" onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
        </form>
      )}

      <form
        className="card stack-sm"
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query, proposedChange);
        }}
      >
        <div className="grid-2">
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#44546F' }}>
              Search Decision Memory (topic, ADR, or issue key)
              <input
                className="input"
                style={{ marginTop: 4 }}
                placeholder="e.g., jwt, SHIP-104, queue, kvs"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#44546F' }}>
              Conflict Check Against Proposed Implementation
              <input
                className="input"
                style={{ marginTop: 4 }}
                placeholder="e.g., Store stateful Redis session on every request"
                value={proposedChange}
                onChange={(e) => setProposedChange(e.target.value)}
              />
            </label>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <Search size={14} /> {loading ? 'Searching...' : 'Search & Check Conflicts'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setQuery('');
              setProposedChange('');
              void runSearch('', '');
            }}
          >
            Reset
          </button>
        </div>
      </form>

      {conflicts.length > 0 && (
        <div className="banner banner-danger">
          <div>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={15} /> Detected Decision Conflicts ({conflicts.length})
            </strong>
            {conflicts.map((c) => (
              <div key={c.id} style={{ marginTop: 6 }}>
                <SeverityLozenge severity={c.severity} />{' '}
                <span style={{ marginLeft: 6 }}>{c.reason}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="stack-sm">
        {decisions.map((d) => (
          <div key={d.id} className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: '#0C66E4' }}>{d.id}</span>
                <h3 style={{ margin: '2px 0 4px', fontSize: 15.5 }}>{d.title}</h3>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <StatusLozenge status={d.status} />
                <select
                  className="select"
                  style={{ width: 135, padding: '4px 8px', fontSize: 12 }}
                  value={d.status}
                  aria-label={`Change status for ${d.id}`}
                  onChange={(e) => void handleStatusChange(d.id, e.target.value as DecisionRecord['status'])}
                >
                  <option value="accepted">accepted</option>
                  <option value="proposed">proposed</option>
                  <option value="superseded">superseded</option>
                  <option value="conflicting">conflicting</option>
                </select>
              </div>
            </div>
            <p style={{ margin: '6px 0 8px', color: '#44546F' }}>{d.rationale}</p>
            <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#626F86', flexWrap: 'wrap' }}>
              <span><strong>Owner:</strong> {d.owner}</span>
              <span><strong>Area:</strong> {d.impactArea}</span>
              <span><strong>Linked Issues:</strong> {d.linkedIssueKeys.join(', ') || 'None'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
