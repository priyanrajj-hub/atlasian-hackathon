import React from 'react';

export function SeverityLozenge({ severity }: { severity: string }) {
  const s = severity.toLowerCase();
  const cls =
    s === 'critical'
      ? 'lozenge-critical'
      : s === 'high'
        ? 'lozenge-high'
        : s === 'medium'
          ? 'lozenge-info'
          : 'lozenge-neutral';
  return <span className={`lozenge ${cls}`}>{severity}</span>;
}

export function StatusLozenge({ status }: { status: string }) {
  const s = status.toLowerCase();
  let cls = 'lozenge-neutral';
  if (s === 'done' || s === 'accepted' || s === 'healthy' || s === 'success') {
    cls = 'lozenge-success';
  } else if (s === 'blocked' || s === 'critical' || s === 'conflicting' || s === 'denied') {
    cls = 'lozenge-critical';
  } else if (s === 'in progress' || s === 'proposed' || s === 'watch' || s === 'at risk') {
    cls = 'lozenge-warning';
  } else if (s === 'superseded') {
    cls = 'lozenge-neutral';
  }
  return <span className={`lozenge ${cls}`}>{status}</span>;
}
