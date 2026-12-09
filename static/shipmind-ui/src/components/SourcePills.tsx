import React from 'react';
import { ExternalLink, FileText, GitCommit, Layers, Network } from 'lucide-react';
import type { EvidenceSource } from '../types';
import { openExternalUrl } from '../api/bridgeClient';

function SourceIcon({ type }: { type: EvidenceSource['type'] }) {
  switch (type) {
    case 'jira_issue':
      return <Layers size={12} />;
    case 'confluence_page':
      return <FileText size={12} />;
    case 'decision_record':
      return <GitCommit size={12} />;
    case 'teamwork_graph':
      return <Network size={12} />;
    default:
      return <Layers size={12} />;
  }
}

export function SourcePills({
  sources,
  onSelectIssue,
}: {
  sources: EvidenceSource[];
  onSelectIssue?: (issueKey: string) => void;
}) {
  if (!sources || sources.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
      {sources.slice(0, 6).map((src) => {
        const isJiraClick = src.type === 'jira_issue' && onSelectIssue;
        return (
          <button
            key={`${src.type}-${src.id}`}
            type="button"
            className="source-pill"
            title={src.excerpt || src.title}
            onClick={() => {
              if (isJiraClick) {
                onSelectIssue(src.id);
              } else if (src.url) {
                void openExternalUrl(src.url);
              }
            }}
            style={{ cursor: isJiraClick || src.url ? 'pointer' : 'default' }}
          >
            <SourceIcon type={src.type} />
            <span>{src.id}</span>
            {src.url && !isJiraClick && <ExternalLink size={10} />}
          </button>
        );
      })}
    </div>
  );
}
