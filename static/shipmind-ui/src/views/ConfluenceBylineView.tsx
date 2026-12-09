import React, { useEffect, useState } from 'react';
import { AlertTriangle, FileText, GitCommit, Network, RefreshCw } from 'lucide-react';
import { callResolver } from '../api/bridgeClient';
import { StatusLozenge } from '../components/StatusLozenge';
import type {
  ConfluenceDocSummary,
  DataMode,
  DecisionConflict,
  DecisionRecord,
  JiraIssueSummary,
  TeamworkGraphInsights,
} from '../types';

interface ConfluenceContextPayload {
  page: ConfluenceDocSummary;
  linkedDecisions: DecisionRecord[];
  conflicts: DecisionConflict[];
  linkedIssues: JiraIssueSummary[];
  teamworkGraph: TeamworkGraphInsights;
  dataMode: DataMode;
}

export function ConfluenceBylineView({ pageId }: { pageId: string }) {
  const [data, setData] = useState<ConfluenceContextPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await callResolver<ConfluenceContextPayload>('getConfluencePageContext', {
        pageId,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Confluence intelligence');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [pageId]);

  if (loading) {
    return <div className="panel-shell">Loading SHIPMIND Confluence context...</div>;
  }

  if (error || !data) {
    return (
      <div className="panel-shell">
        <div className="banner banner-danger">
          <span>{error || 'Unable to load Confluence page context.'}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="panel-shell stack-md">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileText size={16} color="#0C66E4" />
          <strong>{data.page.title}</strong>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {data.page.isStale ? (
            <span className="lozenge lozenge-warning">Stale ({data.page.ageDays}d old)</span>
          ) : (
            <span className="lozenge lozenge-success">Fresh ({data.page.ageDays}d old)</span>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load()}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {data.conflicts.length > 0 && (
        <div className="banner banner-danger">
          <div>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <AlertTriangle size={15} /> Conflict with Active Decisions
            </strong>
            {data.conflicts.map((c) => (
              <div key={c.id} style={{ marginTop: 4 }}>{c.reason}</div>
            ))}
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <GitCommit size={15} /> Linked Technical Decisions ({data.linkedDecisions.length})
            </span>
          </div>
          {data.linkedDecisions.length === 0 ? (
            <p style={{ margin: 0, color: '#626F86', fontSize: 13 }}>
              No Decision Memory records linked to this page yet.
            </p>
          ) : (
            <div className="stack-sm">
              {data.linkedDecisions.map((d) => (
                <div key={d.id} style={{ borderBottom: '1px solid #DFE1E6', paddingBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <strong>{d.id}: {d.title}</strong>
                    <StatusLozenge status={d.status} />
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#44546F' }}>{d.rationale}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Network size={15} /> Linked Jira Work & Graph Contributors
            </span>
          </div>
          <div className="stack-sm">
            {data.linkedIssues.map((issue) => (
              <div key={issue.key} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5 }}>
                <span><strong>{issue.key}</strong>: {issue.summary}</span>
                <StatusLozenge status={issue.status} />
              </div>
            ))}
            {data.teamworkGraph.pageContributors.length > 0 && (
              <div style={{ paddingTop: 8, borderTop: '1px solid #DFE1E6', fontSize: 12 }}>
                <strong>Teamwork Graph Contributors:</strong>{' '}
                {data.teamworkGraph.pageContributors.map((c) => c.name).join(', ')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
