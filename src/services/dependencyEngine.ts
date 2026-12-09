import type {
  DependencyAnalysis,
  DependencyEdge,
  DependencyNode,
  EvidenceSource,
  JiraIssueSummary,
} from '../types/domain.js';

function issueToNode(issue: JiraIssueSummary): DependencyNode {
  return {
    key: issue.key,
    summary: issue.summary,
    status: issue.status,
    statusCategory: issue.statusCategory,
    priority: issue.priority,
    assignee: issue.assignee,
    projectKey: issue.projectKey,
    url: issue.url,
  };
}

function issueToSource(issue: JiraIssueSummary, excerpt?: string): EvidenceSource {
  return {
    type: 'jira_issue',
    id: issue.key,
    title: `${issue.key}: ${issue.summary}`,
    url: issue.url,
    excerpt,
  };
}

const MISSING_DEP_HINT_REGEX = /\b(depends on|waiting on|blocked by|requires|needs coordination with)\b/i;

export function analyzeDependencies(
  targetKey: string,
  issues: JiraIssueSummary[]
): DependencyAnalysis {
  const issueMap = new Map<string, JiraIssueSummary>();
  for (const issue of issues) {
    issueMap.set(issue.key, issue);
  }

  const nodeMap = new Map<string, DependencyNode>();
  const edgeMap = new Map<string, DependencyEdge>();
  const sources: EvidenceSource[] = [];

  for (const issue of issues) {
    nodeMap.set(issue.key, issueToNode(issue));

    for (const link of issue.links) {
      if (!nodeMap.has(link.targetKey)) {
        const linkedIssue = issueMap.get(link.targetKey);
        if (linkedIssue) {
          nodeMap.set(link.targetKey, issueToNode(linkedIssue));
        } else {
          nodeMap.set(link.targetKey, {
            key: link.targetKey,
            summary: link.targetSummary,
            status: link.targetStatus,
            statusCategory:
              link.targetStatus.toLowerCase() === 'done'
                ? 'Done'
                : link.targetStatus.toLowerCase().includes('progress')
                  ? 'In Progress'
                  : 'To Do',
            priority: link.targetPriority ?? 'Medium',
            assignee: null,
            projectKey: link.targetKey.split('-')[0] ?? issue.projectKey,
            url: issue.url.replace(issue.key, link.targetKey),
          });
        }
      }

      if (link.type === 'blocks') {
        const edgeKey = `${issue.key}->${link.targetKey}:blocks`;
        if (!edgeMap.has(edgeKey)) {
          const src = issueToSource(issue, `${issue.key} blocks ${link.targetKey}`);
          edgeMap.set(edgeKey, {
            from: issue.key,
            to: link.targetKey,
            relation: 'blocks',
            source: src,
          });
          sources.push(src);
        }
      } else if (link.type === 'is_blocked_by' || link.type === 'depends_on') {
        const relation = link.type === 'depends_on' ? 'depends_on' : 'blocks';
        const from = link.targetKey;
        const to = issue.key;
        const edgeKey = `${from}->${to}:${relation}`;
        if (!edgeMap.has(edgeKey)) {
          const src = issueToSource(issue, `${issue.key} ${link.type.replace(/_/g, ' ')} ${link.targetKey}`);
          edgeMap.set(edgeKey, {
            from,
            to,
            relation,
            source: src,
          });
          sources.push(src);
        }
      } else if (link.type === 'relates_to') {
        const pair = [issue.key, link.targetKey].sort();
        const edgeKey = `${pair[0]}->${pair[1]}:relates_to`;
        if (!edgeMap.has(edgeKey)) {
          const src = issueToSource(issue, `${issue.key} relates to ${link.targetKey}`);
          edgeMap.set(edgeKey, {
            from: issue.key,
            to: link.targetKey,
            relation: 'relates_to',
            source: src,
          });
          sources.push(src);
        }
      }
    }
  }

  const edges = Array.from(edgeMap.values());
  const directedBlockingEdges = edges.filter((e) => e.relation !== 'relates_to');

  // BFS for upstream blockers & downstream dependents relative to targetKey (or project-wide if targetKey is a project key)
  const isSingleIssue = issueMap.has(targetKey);
  const upstreamSet = new Set<string>();
  const downstreamSet = new Set<string>();

  if (isSingleIssue) {
    const upQueue = [targetKey];
    while (upQueue.length > 0) {
      const curr = upQueue.shift()!;
      for (const edge of directedBlockingEdges) {
        if (edge.to === curr && !upstreamSet.has(edge.from) && edge.from !== targetKey) {
          upstreamSet.add(edge.from);
          upQueue.push(edge.from);
        }
      }
    }

    const downQueue = [targetKey];
    while (downQueue.length > 0) {
      const curr = downQueue.shift()!;
      for (const edge of directedBlockingEdges) {
        if (edge.from === curr && !downstreamSet.has(edge.to) && edge.to !== targetKey) {
          downstreamSet.add(edge.to);
          downQueue.push(edge.to);
        }
      }
    }
  } else {
    for (const edge of directedBlockingEdges) {
      const fromNode = nodeMap.get(edge.from);
      if (fromNode && fromNode.statusCategory !== 'Done') {
        upstreamSet.add(edge.from);
        downstreamSet.add(edge.to);
      }
    }
  }

  // Detect directed cycles via DFS
  const adj = new Map<string, string[]>();
  for (const edge of directedBlockingEdges) {
    const list = adj.get(edge.from) ?? [];
    list.push(edge.to);
    adj.set(edge.from, list);
  }

  const cycles: string[][] = [];
  const state = new Map<string, 'visiting' | 'visited'>();
  const stack: string[] = [];

  function dfs(node: string): void {
    state.set(node, 'visiting');
    stack.push(node);

    for (const next of adj.get(node) ?? []) {
      const nextState = state.get(next);
      if (nextState === 'visiting') {
        const idx = stack.indexOf(next);
        if (idx !== -1) {
          cycles.push([...stack.slice(idx), next]);
        }
      } else if (!nextState) {
        dfs(next);
      }
    }

    stack.pop();
    state.set(node, 'visited');
  }

  for (const key of nodeMap.keys()) {
    if (!state.has(key)) {
      dfs(key);
    }
  }

  // Detect missing dependency links: issue description/status implies dependency but has 0 blocking links
  const missingLinks: DependencyAnalysis['missingLinks'] = [];
  const relevantIssues = isSingleIssue
    ? [issueMap.get(targetKey)!]
    : issues;

  for (const issue of relevantIssues) {
    const hasBlockingLink = issue.links.some(
      (l) => l.type === 'is_blocked_by' || l.type === 'depends_on' || l.type === 'blocks'
    );
    const mentionsDep = MISSING_DEP_HINT_REGEX.test(issue.description);
    const isBlockedStatus = issue.status.toLowerCase().includes('blocked');

    if ((mentionsDep || isBlockedStatus) && !hasBlockingLink && issue.statusCategory !== 'Done') {
      const src = issueToSource(issue, issue.description.slice(0, 140));
      missingLinks.push({
        issueKey: issue.key,
        hint: isBlockedStatus
          ? `${issue.key} is marked "${issue.status}" without an explicit blocking Jira link.`
          : `${issue.key} mentions an external dependency in its description without a formal Jira link.`,
        source: src,
      });
      sources.push(src);
    }
  }

  const upstreamBlockers = Array.from(upstreamSet)
    .map((k) => nodeMap.get(k))
    .filter((n): n is DependencyNode => Boolean(n));

  const downstreamDependents = Array.from(downstreamSet)
    .map((k) => nodeMap.get(k))
    .filter((n): n is DependencyNode => Boolean(n));

  const openUpstream = upstreamBlockers.filter((n) => n.statusCategory !== 'Done').length;
  const summary = isSingleIssue
    ? `${targetKey} has ${upstreamBlockers.length} upstream blocker(s) (${openUpstream} unresolved), ${downstreamDependents.length} downstream dependent(s), and ${cycles.length} dependency cycle(s).`
    : `Project ${targetKey} has ${directedBlockingEdges.length} blocking dependency edge(s), ${openUpstream} active upstream blocker(s), ${missingLinks.length} unlinked dependency hint(s), and ${cycles.length} cycle(s).`;

  return {
    targetKey,
    nodes: Array.from(nodeMap.values()),
    edges,
    upstreamBlockers,
    downstreamDependents,
    cycles,
    missingLinks,
    summary,
    sources,
  };
}
