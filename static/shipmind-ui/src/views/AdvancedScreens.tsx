import React, { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Copy,
  Download,
  FileBarChart2,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { callResolver } from '../api/bridgeClient';
import { ConfidenceGauge } from '../components/ConfidenceGauge';
import { DependencyGraphSvg } from '../components/DependencyGraphSvg';
import { SourcePills } from '../components/SourcePills';
import { SeverityLozenge, StatusLozenge } from '../components/StatusLozenge';
import type {
  AppSettings,
  AuditEntry,
  DeliveryReport,
  DependencyAnalysis,
  EvidenceSource,
  ProjectIntelligenceReport,
} from '../types';

export function DependencyExplorerScreen({
  intel,
  onInvestigateIssue,
}: {
  intel: ProjectIntelligenceReport;
  onInvestigateIssue: (issueKey: string) => void;
}) {
  const [targetKey, setTargetKey] = useState(intel.projectKey);
  const [analysis, setAnalysis] = useState<DependencyAnalysis>(intel.dependencies);
  const [loading, setLoading] = useState(false);

  async function runExplore(key: string) {
    setLoading(true);
    try {
      const res = await callResolver<{ dependencies: DependencyAnalysis }>('explainDependencies', {
        targetKey: key,
      });
      setAnalysis(res.dependencies);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Dependency & Blast-Radius Explorer</h1>
          <p className="page-description">
            Trace upstream blockers, downstream dependents, circular dependency chains, and untracked dependency mentions.
          </p>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="select"
          style={{ width: 320 }}
          value={targetKey}
          onChange={(e) => {
            setTargetKey(e.target.value);
            void runExplore(e.target.value);
          }}
        >
          <option value={intel.projectKey}>Entire Project ({intel.projectKey})</option>
          {intel.issues.map((i) => (
            <option key={i.key} value={i.key}>
              {i.key} — {i.summary.slice(0, 42)}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-primary" onClick={() => void runExplore(targetKey)} disabled={loading}>
          {loading ? 'Analyzing...' : 'Analyze Dependencies'}
        </button>
      </div>

      <div className="card">
        <div className="card-title">Dependency Topology</div>
        <p style={{ margin: '0 0 12px', color: '#44546F', fontSize: 13 }}>{analysis.summary}</p>
        <DependencyGraphSvg analysis={analysis} onSelectIssue={onInvestigateIssue} />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title">Upstream Blockers ({analysis.upstreamBlockers.length})</div>
          {analysis.upstreamBlockers.length === 0 ? (
            <p style={{ margin: 0, color: '#626F86' }}>No upstream blockers detected.</p>
          ) : (
            <div className="stack-sm">
              {analysis.upstreamBlockers.map((b) => (
                <div key={b.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <button
                      type="button"
                      className="source-pill"
                      onClick={() => onInvestigateIssue(b.key)}
                    >
                      {b.key}
                    </button>{' '}
                    <span style={{ fontSize: 13 }}>{b.summary}</span>
                  </div>
                  <StatusLozenge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title">Downstream Dependents & Missing Links</div>
          <div className="stack-sm">
            {analysis.downstreamDependents.map((d) => (
              <div key={d.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div>
                  <button
                    type="button"
                    className="source-pill"
                    onClick={() => onInvestigateIssue(d.key)}
                  >
                    {d.key}
                  </button>{' '}
                  <span style={{ fontSize: 13 }}>{d.summary}</span>
                </div>
                <StatusLozenge status={d.status} />
              </div>
            ))}
            {analysis.missingLinks.map((m) => (
              <div key={m.issueKey} className="banner banner-warning">
                <span>{m.hint}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const MCP_TOOLS = [
  { name: 'investigate_issue_context', verb: 'GET', desc: 'Full Jira, Confluence, Decision Memory & TWG context for an issue.' },
  { name: 'analyze_project_risk', verb: 'GET', desc: 'Blockers, stale docs, decision conflicts & Delivery Confidence index.' },
  { name: 'find_related_decisions', verb: 'GET', desc: 'Search Decision Memory and check proposed changes for conflicts.' },
  { name: 'explain_dependencies', verb: 'GET', desc: 'Upstream blockers, downstream blast radius & cycle detection.' },
  { name: 'generate_delivery_report', verb: 'GET', desc: 'Structured executive health summary with source citations.' },
];

export function AgentConsoleScreen({
  intel,
  onInvestigateIssue,
}: {
  intel: ProjectIntelligenceReport;
  onInvestigateIssue: (issueKey: string) => void;
}) {
  const [prompt, setPrompt] = useState('Why is SHIP-101 blocked and which decisions conflict?');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<{
      question: string;
      answer: string;
      toolInvoked: string;
      sources: EvidenceSource[];
      payload: unknown;
    }>
  >([]);

  async function submitPrompt(q: string) {
    if (!q.trim()) return;
    setRunning(true);
    setError(null);
    try {
      const res = await callResolver<{
        answer: string;
        toolInvoked: string;
        evidenceSources: EvidenceSource[];
        structuredPayload: unknown;
      }>('askAgentAssistant', {
        prompt: q,
        projectKey: intel.projectKey,
      });
      setHistory((prev) => [
        {
          question: q,
          answer: res.answer,
          toolInvoked: res.toolInvoked,
          sources: res.evidenceSources ?? [],
          payload: res.structuredPayload,
        },
        ...prev,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Agent invocation failed');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Rovo Engineering Agent & MCP Console</h1>
          <p className="page-description">
            Query SHIPMIND intelligence tools directly. In Atlassian Cloud, these exact same actions power <code className="mono">rovo:agent</code> and <code className="mono">rovo:mcp</code>.
          </p>
        </div>
        <span className="lozenge lozenge-discovery">rovo:agent + rovo:mcp</span>
      </div>

      <div className="card">
        <div className="card-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Bot size={16} color="#5E4DB2" /> Ask SHIPMIND Engineering Agent
          </span>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitPrompt(prompt);
          }}
          style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
        >
          <input
            className="input"
            style={{ flex: 1, minWidth: 260 }}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask about blockers, decisions, dependencies, or project risks..."
          />
          <button type="submit" className="btn btn-primary" disabled={running}>
            <Send size={14} /> {running ? 'Running Tool...' : 'Execute'}
          </button>
        </form>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          {[
            'Investigate context for SHIP-101',
            'Analyze project risks and delivery confidence for SHIP',
            'Check if stateful Redis session lookup conflicts with existing decisions',
            'Explain dependencies for SHIP-106',
            'Generate executive delivery report for SHIP',
          ].map((starter) => (
            <button
              key={starter}
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => {
                setPrompt(starter);
                void submitPrompt(starter);
              }}
            >
              {starter}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="banner banner-danger">{error}</div>}

      <div className="grid-2">
        <div className="stack-sm">
          {history.length === 0 ? (
            <div className="card" style={{ color: '#626F86' }}>
              Run a starter prompt above to inspect live tool routing, evidence citations, and structured MCP payloads.
            </div>
          ) : (
            history.map((item, idx) => (
              <div key={idx} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <strong>{item.question}</strong>
                  <span className="lozenge lozenge-discovery">{item.toolInvoked}</span>
                </div>
                <pre
                  style={{
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'inherit',
                    fontSize: 13,
                    color: '#172B4D',
                    background: '#F7F8F9',
                    padding: 12,
                    borderRadius: 6,
                    border: '1px solid #DFE1E6',
                  }}
                >
                  {item.answer}
                </pre>
                <SourcePills sources={item.sources} onSelectIssue={onInvestigateIssue} />
              </div>
            ))
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Terminal size={15} /> Exposed Atlassian MCP Tools (`rovo:mcp`)
            </span>
          </div>
          <div className="stack-sm">
            {MCP_TOOLS.map((tool) => (
              <div key={tool.name} style={{ padding: 10, border: '1px solid #DFE1E6', borderRadius: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <code className="mono" style={{ fontWeight: 700, color: '#0C66E4' }}>{tool.name}</code>
                  <span className="lozenge lozenge-info">{tool.verb}</span>
                </div>
                <div style={{ fontSize: 12.5, color: '#44546F', marginTop: 4 }}>{tool.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReportsScreen({
  intel,
  onInvestigateIssue,
}: {
  intel: ProjectIntelligenceReport;
  onInvestigateIssue: (issueKey: string) => void;
}) {
  const [report, setReport] = useState<DeliveryReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  async function loadReport() {
    setLoading(true);
    try {
      const res = await callResolver<DeliveryReport>('generateReport', {
        projectKey: intel.projectKey,
      });
      setReport(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadReport();
  }, [intel.projectKey]);

  function formatMarkdown(r: DeliveryReport): string {
    return [
      `# SHIPMIND AI Delivery Report — ${r.projectKey}`,
      `Generated: ${r.generatedAt} | Mode: ${r.dataMode.toUpperCase()}`,
      '',
      '## Executive Summary',
      r.executiveSummary,
      '',
      `## Delivery Confidence: ${r.confidence.score}/100 (${r.confidence.band})`,
      r.confidence.methodologySummary,
      `> ${r.confidence.disclaimer}`,
      '',
      '## Top Engineering Risks',
      ...r.topRisks.map((risk) => `- **[${risk.severity.toUpperCase()}]** ${risk.title} — ${risk.recommendedAction}`),
      '',
      '## Recommended Actions',
      ...r.recommendedActions.map((a) => `- ${a}`),
    ].join('\n');
  }

  function handleDownloadJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shipmind-report-${report.projectKey.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCopyMarkdown() {
    if (!report) return;
    await navigator.clipboard.writeText(formatMarkdown(report));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading || !report) {
    return <div className="card">Generating executive delivery report...</div>;
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Executive Delivery Reports</h1>
          <p className="page-description">
            Exportable, evidence-backed engineering health briefing for stakeholders and sprint reviews.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={() => void handleCopyMarkdown()}>
            <Copy size={14} /> {copied ? 'Copied Markdown!' : 'Copy Markdown'}
          </button>
          <button type="button" className="btn btn-primary" onClick={handleDownloadJson}>
            <Download size={14} /> Export JSON
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <FileBarChart2 size={16} color="#0C66E4" /> Executive Summary
          </span>
          <span className="lozenge lozenge-info">{report.dataMode}</span>
        </div>
        <p style={{ margin: 0, fontSize: 14, color: '#172B4D' }}>{report.executiveSummary}</p>
        <SourcePills sources={report.sources} onSelectIssue={onInvestigateIssue} />
      </div>

      <ConfidenceGauge confidence={report.confidence} />

      <div className="grid-2">
        <div className="card">
          <div className="card-title">Top Risks Highlighted ({report.topRisks.length})</div>
          <div className="stack-sm">
            {report.topRisks.map((risk) => (
              <div key={risk.id} style={{ paddingBottom: 8, borderBottom: '1px solid #DFE1E6' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{risk.title}</strong>
                  <SeverityLozenge severity={risk.severity} />
                </div>
                <div style={{ fontSize: 12.5, color: '#44546F', marginTop: 3 }}>{risk.recommendedAction}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-title">Key Technical Decisions ({report.keyDecisions.length})</div>
          <div className="stack-sm">
            {report.keyDecisions.map((d) => (
              <div key={d.id} style={{ paddingBottom: 8, borderBottom: '1px solid #DFE1E6' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{d.id}: {d.title}</strong>
                  <StatusLozenge status={d.status} />
                </div>
                <div style={{ fontSize: 12, color: '#626F86', marginTop: 2 }}>
                  Owner: {d.owner} · {d.impactArea}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsScreen({
  onRefresh,
}: {
  onRefresh: () => Promise<void>;
}) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [allowlistText, setAllowlistText] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadSettings() {
    const res = await callResolver<{ settings: AppSettings; auditLogs: AuditEntry[] }>('getSettings');
    setSettings(res.settings);
    setAuditLogs(res.auditLogs ?? []);
    setAllowlistText((res.settings.authorizedWriteProjects ?? []).join(', '));
  }

  useEffect(() => {
    void loadSettings();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const authorizedWriteProjects = allowlistText
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      await callResolver('saveSettings', {
        ...settings,
        authorizedWriteProjects,
      });
      setStatusMsg('Settings saved to Forge storage.');
      await loadSettings();
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleSeedDemo() {
    setStatusMsg(null);
    const res = await callResolver<{ seededCount: number }>('seedDemoWorkspace');
    setStatusMsg(`Demo Workspace refreshed (${res.seededCount} Decision Memory records ready).`);
    await onRefresh();
  }

  if (!settings) {
    return <div className="card">Loading governance settings...</div>;
  }

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings, Security & Integrations</h1>
          <p className="page-description">
            Configure least-privilege write authorization, stale documentation thresholds, and workspace data sources.
          </p>
        </div>
      </div>

      {statusMsg && (
        <div className="banner banner-success">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={15} /> {statusMsg}
          </span>
        </div>
      )}

      <form className="card stack-md" onSubmit={(e) => void handleSave(e)}>
        <div className="card-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={16} color="#0C66E4" /> Governance & Integration Controls
          </span>
        </div>

        <div className="grid-2">
          <label style={{ fontSize: 13, fontWeight: 600 }}>
            Default Project Key
            <input
              className="input"
              style={{ marginTop: 4 }}
              value={settings.defaultProjectKey}
              onChange={(e) => setSettings({ ...settings, defaultProjectKey: e.target.value.toUpperCase() })}
            />
          </label>
          <label style={{ fontSize: 13, fontWeight: 600 }}>
            Stale Confluence Doc Threshold (Days)
            <input
              type="number"
              min={7}
              max={730}
              className="input"
              style={{ marginTop: 4 }}
              value={settings.staleDocThresholdDays}
              onChange={(e) =>
                setSettings({ ...settings, staleDocThresholdDays: Number(e.target.value) || 90 })
              }
            />
          </label>
        </div>

        <label style={{ fontSize: 13, fontWeight: 600 }}>
          Authorized Write Project Allowlist (comma-separated Jira project keys; blank = any user-accessible project)
          <input
            className="input"
            style={{ marginTop: 4 }}
            value={allowlistText}
            placeholder="e.g., SHIP, ENG"
            onChange={(e) => setAllowlistText(e.target.value)}
          />
        </label>

        <div className="stack-sm">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
            <input
              type="checkbox"
              checked={settings.enableDemoFallback}
              onChange={(e) => setSettings({ ...settings, enableDemoFallback: e.target.checked })}
            />
            Enable clearly-labeled Demo Workspace fallback when live Jira/Confluence data is unavailable
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
            <input
              type="checkbox"
              checked={settings.allowRovoWriteActions}
              onChange={(e) => setSettings({ ...settings, allowRovoWriteActions: e.target.checked })}
            />
            Allow authorized Rovo / Mitigation write actions (creating Jira mitigation tasks via <code className="mono">asUser()</code>)
          </label>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void handleSeedDemo()}>
            <RefreshCw size={14} /> Reset / Seed Demo Decisions
          </button>
        </div>
      </form>

      <div className="card">
        <div className="card-title">Security & Write Action Audit Log ({auditLogs.length})</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>Status</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="mono" style={{ fontSize: 12 }}>{new Date(log.timestamp).toLocaleString()}</td>
                  <td><code className="mono">{log.action}</code></td>
                  <td>{log.actor}</td>
                  <td><strong>{log.target}</strong></td>
                  <td><StatusLozenge status={log.status} /></td>
                  <td>{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
