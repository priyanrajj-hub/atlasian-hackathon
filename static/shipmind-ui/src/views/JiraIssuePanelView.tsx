import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, GitCommit, Plus, RefreshCw } from 'lucide-react';
import { callResolver } from '../api/bridgeClient';
import { SourcePills } from '../components/SourcePills';
import { SeverityLozenge, StatusLozenge } from '../components/StatusLozenge';
import type { IssueContextReport } from '../types';

export function JiraIssuePanelView({ issueKey }: { issueKey: string }) {
  const [data, setData] = useState<IssueContextReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showLogForm, setShowLogForm] = useState(false);
  const [title, setTitle] = useState('');
  const [rationale, setRationale] = useState('');
  const [impactArea, setImpactArea] = useState('Architecture');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await callResolver<IssueContextReport>('investigateIssue', { issueKey });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load issue intelligence');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [issueKey]);

  async function handleLogDecision(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await callResolver<{ decision: { id: string }; conflictsDetected: unknown[] }>(
        'createDecision',
        { title, rationale, impactArea, issueKey }
      );
      setTitle('');
      setRationale('');
      setShowLogForm(false);
      setSaveMessage(
        `Recorded ${res.decision.id}${res.conflictsDetected.length ? ` (${res.conflictsDetected.length} conflict alert!)` : ''}.`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save decision');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="panel-shell">
        <p style={{ color: '#44546F' }}>Analyzing context, decisions, and risks for {issueKey}...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="panel-shell">
        <div className="banner banner-danger">
          <span>{error || 'Unable to load issue context.'}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="panel-shell stack-md">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: 15 }}>SHIPMIND Context & Decision Memory</strong>
          <span className="lozenge lozenge-info">{data.dataMode === 'demo' ? 'Demo Workspace' : 'Live Jira'}</span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowLogForm((v) => !v)}
          >
            <Plus size={14} /> Log Decision
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {saveMessage && (
        <div className="banner banner-success">
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={15} /> {saveMessage}
          </span>
        </div>
      )}

      {showLogForm && (
        <form className="card stack-sm" onSubmit={(e) => void handleLogDecision(e)}>
          <div className="card-title">Record Technical Decision for {data.issue.key}</div>
          <input
            className="input"
            placeholder="Decision title (e.g., Enforce stateless JWT verification)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="Impact area (e.g., Authentication, API, Storage)"
            value={impactArea}
            onChange={(e) => setImpactArea(e.target.value)}
          />
          <textarea
            className="textarea"
            rows={3}
            placeholder="Rationale and architectural trade-offs..."
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
            required
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? 'Saving...' : 'Save Decision'}
            </button>
            <button
              type="button"
              className="btn btn-subtle btn-sm"
              onClick={() => setShowLogForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="card">
        <div className="card-title">Why This Task Matters</div>
        <p style={{ margin: 0, color: '#172B4D', fontSize: 13.5 }}>{data.whyThisMatters}</p>
        <SourcePills sources={data.sources} />
      </div>

      {data.decisionConflicts.length > 0 && (
        <div className="banner banner-danger">
          <div>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={15} /> Decision Conflict Detected
            </strong>
            {data.decisionConflicts.map((c) => (
              <div key={c.id} style={{ marginTop: 4 }}>{c.reason}</div>
            ))}
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <GitCommit size={15} /> Decision Timeline ({data.relatedDecisions.length})
            </span>
          </div>
          {data.relatedDecisions.length === 0 ? (
            <p style={{ margin: 0, color: '#626F86', fontSize: 13 }}>
              No decisions linked yet. Use "Log Decision" above to capture architectural rationale.
            </p>
          ) : (
            <div className="stack-sm">
              {data.relatedDecisions.map((d) => (
                <div key={d.id} style={{ paddingBottom: 8, borderBottom: '1px solid #DFE1E6' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: 13 }}>{d.id}: {d.title}</strong>
                    <StatusLozenge status={d.status} />
                  </div>
                  <p style={{ margin: '4px 0', color: '#44546F', fontSize: 12.5 }}>{d.rationale}</p>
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
            {data.relevantDocs.map((doc) => (
              <div key={doc.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5 }}>
                <span>{doc.title}</span>
                {doc.isStale ? (
                  <span className="lozenge lozenge-warning">Stale ({doc.ageDays}d)</span>
                ) : (
                  <span className="lozenge lozenge-success">Fresh</span>
                )}
              </div>
            ))}
            {data.risks.map((risk) => (
              <div key={risk.id} style={{ paddingTop: 6, borderTop: '1px solid #DFE1E6', fontSize: 12.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                  <strong>{risk.title}</strong>
                  <SeverityLozenge severity={risk.severity} />
                </div>
                <div style={{ color: '#44546F', marginTop: 2 }}>{risk.recommendedAction}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
