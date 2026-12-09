import type {
  AppSettings,
  AuditEntry,
  ConfluenceDocSummary,
  DecisionConflict,
  DecisionRecord,
  DeliveryConfidenceReport,
  DeliveryReport,
  DependencyAnalysis,
  EngineeringRisk,
  IssueContextReport,
  JiraIssueSummary,
  ProjectIntelligenceReport,
  TeamworkGraphInsights,
} from '../types';

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86400000).toISOString();
}

const PREVIEW_ISSUES: JiraIssueSummary[] = [
  {
    key: 'SHIP-101',
    id: '10101',
    summary: 'Unify Edge Gateway OAuth2 token validation across microservices',
    description:
      'Replace legacy shared session cookies with edge-verified OAuth2 JWT validation across billing, search, and context APIs. Must preserve sub-25ms p95 verification latency.',
    status: 'Blocked',
    statusCategory: 'In Progress',
    priority: 'Highest',
    issueType: 'Epic',
    projectKey: 'SHIP',
    assignee: 'Aarav Mehta',
    reporter: 'Priya Nair',
    labels: ['security', 'auth', 'architecture', 'q4-release'],
    components: ['Edge Gateway', 'Identity'],
    createdAt: daysAgo(32),
    updatedAt: daysAgo(2),
    url: 'https://demo.atlassian.net/browse/SHIP-101',
    links: [
      {
        id: 'lnk-1',
        type: 'is_blocked_by',
        direction: 'inward',
        targetKey: 'SHIP-104',
        targetSummary: 'Resolve conflicting session storage strategy for Gateway v2',
        targetStatus: 'In Progress',
        targetPriority: 'Highest',
      },
      {
        id: 'lnk-2',
        type: 'blocks',
        direction: 'outward',
        targetKey: 'SHIP-102',
        targetSummary: 'Roll out multi-tenant workspace isolation in Context API',
        targetStatus: 'To Do',
        targetPriority: 'High',
      },
    ],
  },
  {
    key: 'SHIP-102',
    id: '10102',
    summary: 'Roll out multi-tenant workspace isolation in Context API',
    description:
      'Enforce strict tenant partition keys on Context API queries and Forge KVS namespaces. Depends on Edge Gateway claims propagation from SHIP-101.',
    status: 'To Do',
    statusCategory: 'To Do',
    priority: 'High',
    issueType: 'Story',
    projectKey: 'SHIP',
    assignee: 'Elena Rostova',
    reporter: 'Aarav Mehta',
    labels: ['security', 'multi-tenant', 'api'],
    components: ['Context API'],
    createdAt: daysAgo(21),
    updatedAt: daysAgo(4),
    url: 'https://demo.atlassian.net/browse/SHIP-102',
    links: [
      {
        id: 'lnk-4',
        type: 'is_blocked_by',
        direction: 'inward',
        targetKey: 'SHIP-101',
        targetSummary: 'Unify Edge Gateway OAuth2 token validation across microservices',
        targetStatus: 'Blocked',
        targetPriority: 'Highest',
      },
      {
        id: 'lnk-5',
        type: 'blocks',
        direction: 'outward',
        targetKey: 'SHIP-106',
        targetSummary: 'Launch enterprise customer pilot onboarding portal',
        targetStatus: 'To Do',
        targetPriority: 'Highest',
      },
    ],
  },
  {
    key: 'SHIP-103',
    id: '10103',
    summary: 'Migrate event ingestion pipeline to asynchronous Forge Queue consumer',
    description:
      'Decouple webhook ingestion from synchronous issue analysis to eliminate timeout spikes during bulk Jira imports. Needs coordination with Search Indexing service.',
    status: 'In Progress',
    statusCategory: 'In Progress',
    priority: 'High',
    issueType: 'Story',
    projectKey: 'SHIP',
    assignee: null,
    reporter: 'Priya Nair',
    labels: ['reliability', 'async', 'queues'],
    components: ['Ingestion'],
    createdAt: daysAgo(19),
    updatedAt: daysAgo(9),
    url: 'https://demo.atlassian.net/browse/SHIP-103',
    links: [
      {
        id: 'lnk-6',
        type: 'relates_to',
        direction: 'outward',
        targetKey: 'SHIP-107',
        targetSummary: 'Upgrade Confluence sync indexer for delta page updates',
        targetStatus: 'In Progress',
        targetPriority: 'Medium',
      },
    ],
  },
  {
    key: 'SHIP-104',
    id: '10104',
    summary: 'Resolve conflicting session storage strategy for Gateway v2',
    description:
      'Team A implemented stateful Redis session lookup while ADR-002 mandated stateless JWT claims at the edge. Reconcile before enabling production traffic.',
    status: 'In Progress',
    statusCategory: 'In Progress',
    priority: 'Highest',
    issueType: 'Bug',
    projectKey: 'SHIP',
    assignee: 'Marcus Vance',
    reporter: 'Aarav Mehta',
    labels: ['auth', 'decision-conflict', 'jwt', 'redis'],
    components: ['Edge Gateway', 'Identity'],
    createdAt: daysAgo(15),
    updatedAt: daysAgo(1),
    url: 'https://demo.atlassian.net/browse/SHIP-104',
    links: [
      {
        id: 'lnk-7',
        type: 'blocks',
        direction: 'outward',
        targetKey: 'SHIP-101',
        targetSummary: 'Unify Edge Gateway OAuth2 token validation across microservices',
        targetStatus: 'Blocked',
        targetPriority: 'Highest',
      },
    ],
  },
  {
    key: 'SHIP-105',
    id: '10105',
    summary: 'Publish updated API Gateway runbook and key rotation SOP',
    description:
      'Current Confluence runbook still references deprecated v1 cookie secret rotation and manual restarts. Must be updated before SOC2 audit window.',
    status: 'To Do',
    statusCategory: 'To Do',
    priority: 'Medium',
    issueType: 'Task',
    projectKey: 'SHIP',
    assignee: null,
    reporter: 'Elena Rostova',
    labels: ['documentation', 'security', 'runbook'],
    components: ['Edge Gateway'],
    createdAt: daysAgo(18),
    updatedAt: daysAgo(12),
    url: 'https://demo.atlassian.net/browse/SHIP-105',
    links: [],
  },
  {
    key: 'SHIP-106',
    id: '10106',
    summary: 'Launch enterprise customer pilot onboarding portal',
    description:
      'Deliver self-serve workspace provisioning and audit log export for 5 design-partner teams. Blocked by multi-tenant isolation readiness.',
    status: 'Blocked',
    statusCategory: 'To Do',
    priority: 'Highest',
    issueType: 'Story',
    projectKey: 'SHIP',
    assignee: 'Priya Nair',
    reporter: 'Priya Nair',
    labels: ['q4-release', 'enterprise', 'milestone'],
    components: ['Portal'],
    createdAt: daysAgo(25),
    updatedAt: daysAgo(3),
    url: 'https://demo.atlassian.net/browse/SHIP-106',
    links: [
      {
        id: 'lnk-8',
        type: 'is_blocked_by',
        direction: 'inward',
        targetKey: 'SHIP-102',
        targetSummary: 'Roll out multi-tenant workspace isolation in Context API',
        targetStatus: 'To Do',
        targetPriority: 'High',
      },
    ],
  },
  {
    key: 'SHIP-107',
    id: '10107',
    summary: 'Upgrade Confluence sync indexer for delta page updates',
    description:
      'Switch Confluence content crawler to v2 cursor pagination and track page version timestamps for stale-doc detection.',
    status: 'In Progress',
    statusCategory: 'In Progress',
    priority: 'Medium',
    issueType: 'Task',
    projectKey: 'SHIP',
    assignee: 'Elena Rostova',
    reporter: 'Elena Rostova',
    labels: ['confluence', 'sync'],
    components: ['Ingestion'],
    createdAt: daysAgo(10),
    updatedAt: daysAgo(1),
    url: 'https://demo.atlassian.net/browse/SHIP-107',
    links: [],
  },
  {
    key: 'SHIP-108',
    id: '10108',
    summary: 'Instrument Forge resolver telemetry and permission audit logs',
    description:
      'Emit structured audit entries whenever a Rovo action creates or updates Jira entities. Completed and verified in staging.',
    status: 'Done',
    statusCategory: 'Done',
    priority: 'High',
    issueType: 'Task',
    projectKey: 'SHIP',
    assignee: 'Marcus Vance',
    reporter: 'Priya Nair',
    labels: ['security', 'observability'],
    components: ['Identity', 'Governance'],
    createdAt: daysAgo(28),
    updatedAt: daysAgo(5),
    url: 'https://demo.atlassian.net/browse/SHIP-108',
    links: [],
  },
];

const PREVIEW_DOCS: ConfluenceDocSummary[] = [
  {
    id: '88001',
    title: 'ADR-002: Stateless Edge JWT Authentication Architecture',
    spaceKey: 'ENG',
    spaceName: 'Engineering Architecture',
    excerpt:
      'All public API traffic enters through Edge Gateway using short-lived stateless RS256 JWT tokens. Services must not depend on centralized Redis session lookups in the hot request path.',
    author: 'Aarav Mehta',
    lastUpdatedAt: daysAgo(14),
    ageDays: 14,
    isStale: false,
    linkedIssueKeys: ['SHIP-101', 'SHIP-104', 'SHIP-102'],
    tags: ['auth', 'jwt', 'gateway', 'stateless'],
    url: 'https://demo.atlassian.net/wiki/spaces/ENG/pages/88001',
  },
  {
    id: '88002',
    title: 'API Gateway v1 Session & Key Rotation Runbook',
    spaceKey: 'OPS',
    spaceName: 'Platform Operations',
    excerpt:
      'Legacy SOP describing shared HMAC session cookies, manual Redis cache flush steps, and quarterly secret rotation via SSH bastion.',
    author: 'Marcus Vance',
    lastUpdatedAt: daysAgo(142),
    ageDays: 142,
    isStale: true,
    linkedIssueKeys: ['SHIP-101', 'SHIP-105', 'SHIP-104'],
    tags: ['runbook', 'gateway', 'redis', 'cookies'],
    url: 'https://demo.atlassian.net/wiki/spaces/OPS/pages/88002',
  },
  {
    id: '88003',
    title: 'RFC-014: Multi-Tenant Context Partitioning & KVS Design',
    spaceKey: 'ENG',
    spaceName: 'Engineering Architecture',
    excerpt:
      'Defines installation-scoped storage isolation in Forge KVS and tenant claim validation rules for Context API.',
    author: 'Elena Rostova',
    lastUpdatedAt: daysAgo(11),
    ageDays: 11,
    isStale: false,
    linkedIssueKeys: ['SHIP-102', 'SHIP-106'],
    tags: ['multi-tenant', 'kvs', 'security'],
    url: 'https://demo.atlassian.net/wiki/spaces/ENG/pages/88003',
  },
  {
    id: '88004',
    title: 'Asynchronous Webhook & Queue Reliability Spec',
    spaceKey: 'ENG',
    spaceName: 'Engineering Architecture',
    excerpt:
      'Specifies idempotent queue consumers, dead-letter retries, and backpressure limits for bulk Jira/Confluence ingestion.',
    author: 'Priya Nair',
    lastUpdatedAt: daysAgo(108),
    ageDays: 108,
    isStale: true,
    linkedIssueKeys: ['SHIP-103', 'SHIP-107'],
    tags: ['async', 'queues', 'ingestion'],
    url: 'https://demo.atlassian.net/wiki/spaces/ENG/pages/88004',
  },
];

let previewDecisions: DecisionRecord[] = [
  {
    id: 'DEC-001',
    title: 'Adopt Atlassian Forge Native Runtime & KVS for Tenant Isolation',
    rationale:
      'Forge KVS isolates tenant records per installation boundary automatically and eliminates external database credential sprawl during enterprise security reviews.',
    impactArea: 'Storage & Security',
    status: 'accepted',
    owner: 'Elena Rostova',
    linkedIssueKeys: ['SHIP-102', 'SHIP-108'],
    linkedPageIds: ['88003'],
    tags: ['forge', 'kvs', 'multi-tenant', 'isolation'],
    createdAt: daysAgo(40),
    updatedAt: daysAgo(11),
    dataMode: 'demo',
    source: {
      type: 'decision_record',
      id: 'DEC-001',
      title: 'DEC-001: Adopt Forge Native Runtime & KVS',
      url: 'https://demo.atlassian.net/wiki/spaces/ENG/pages/88003',
    },
  },
  {
    id: 'DEC-002',
    title: 'Enforce Stateless Edge JWT Verification Without Central Session Store',
    rationale:
      'Edge Gateway must verify RS256 JWT tokens statelessly using cached JWKS keys so p95 latency stays under 25ms and auth outages cannot cascade from Redis.',
    impactArea: 'Authentication & Gateway',
    status: 'accepted',
    owner: 'Aarav Mehta',
    linkedIssueKeys: ['SHIP-101', 'SHIP-104'],
    linkedPageIds: ['88001'],
    tags: ['auth', 'jwt', 'stateless', 'gateway', 'redis'],
    createdAt: daysAgo(28),
    updatedAt: daysAgo(14),
    dataMode: 'demo',
    source: {
      type: 'decision_record',
      id: 'DEC-002',
      title: 'DEC-002: Stateless Edge JWT Verification',
      url: 'https://demo.atlassian.net/wiki/spaces/ENG/pages/88001',
    },
  },
  {
    id: 'DEC-003',
    title: 'Use Asynchronous Queue Consumers for Bulk Jira & Confluence Ingestion',
    rationale:
      'Synchronous ingestion exceeded request timeouts on sites with >5,000 issues. Moving to asynchronous batching decouples webhook ingestion from risk indexing.',
    impactArea: 'Ingestion Pipeline',
    status: 'accepted',
    owner: 'Priya Nair',
    linkedIssueKeys: ['SHIP-103', 'SHIP-107'],
    linkedPageIds: ['88004'],
    tags: ['async', 'queue', 'ingestion'],
    createdAt: daysAgo(35),
    updatedAt: daysAgo(19),
    dataMode: 'demo',
    source: {
      type: 'decision_record',
      id: 'DEC-003',
      title: 'DEC-003: Asynchronous Queue Ingestion',
      url: 'https://demo.atlassian.net/wiki/spaces/ENG/pages/88004',
    },
  },
  {
    id: 'DEC-004',
    title: 'Gateway v2 Stateful Redis Session Lookup for Instant Revocation',
    rationale:
      'Proposal from Identity Squad to check a centralized stateful Redis session store on every Gateway v2 API request to support immediate token revocation.',
    impactArea: 'Authentication & Gateway',
    status: 'proposed',
    owner: 'Marcus Vance',
    linkedIssueKeys: ['SHIP-104', 'SHIP-101'],
    linkedPageIds: ['88002'],
    tags: ['auth', 'stateful', 'redis', 'session', 'gateway'],
    createdAt: daysAgo(6),
    updatedAt: daysAgo(1),
    dataMode: 'demo',
    source: {
      type: 'decision_record',
      id: 'DEC-004',
      title: 'DEC-004: Stateful Redis Session Lookup',
      url: 'https://demo.atlassian.net/browse/SHIP-104',
    },
  },
  {
    id: 'DEC-005',
    title: 'Use Legacy HMAC Shared Cookies Between Internal Services',
    rationale:
      'Initial prototype authentication mechanism prior to OAuth2/JWT standardization; superseded by DEC-002.',
    impactArea: 'Authentication & Gateway',
    status: 'superseded',
    owner: 'Marcus Vance',
    linkedIssueKeys: ['SHIP-105'],
    linkedPageIds: ['88002'],
    tags: ['auth', 'cookies', 'hmac', 'legacy'],
    createdAt: daysAgo(150),
    updatedAt: daysAgo(142),
    dataMode: 'demo',
    source: {
      type: 'decision_record',
      id: 'DEC-005',
      title: 'DEC-005: Legacy HMAC Shared Cookies (Superseded)',
      url: 'https://demo.atlassian.net/wiki/spaces/OPS/pages/88002',
    },
  },
];

let previewSettings: AppSettings = {
  defaultProjectKey: 'SHIP',
  staleDocThresholdDays: 90,
  enableDemoFallback: true,
  allowRovoWriteActions: false,
  authorizedWriteProjects: ['SHIP'],
};

let previewAuditLogs: AuditEntry[] = [
  {
    id: 'AUD-INIT',
    timestamp: daysAgo(1),
    action: 'workspace_initialized',
    actor: 'system',
    target: 'SHIP',
    status: 'success',
    detail: 'Demo Workspace seeded with 8 Jira issues, 4 Confluence pages, and 5 Decision Memory records.',
  },
];

const PREVIEW_TWG: TeamworkGraphInsights = {
  available: true,
  mode: 'fallback',
  statusMessage:
    'Local Preview Demo Graph (inside Atlassian Cloud, queries run live via api.asUser().requestTeamworkGraph).',
  curatedQueriesUsed: [
    'atlassianUserAssignedJiraWorkItems',
    'atlassianUserRecentlyViewed',
    'atlassianUserPullRequests',
    'atlassianUserInTeams',
    'confluencePageLinkedConfluencePages',
    'confluencePageContributors',
  ],
  assignedWorkItems: [
    {
      id: 'ari:cloud:jira::issue/10101',
      title: 'SHIP-101: Unify Edge Gateway OAuth2 token validation across microservices',
      status: 'Blocked',
      nodeType: 'JiraWorkItem',
      url: 'https://demo.atlassian.net/browse/SHIP-101',
    },
    {
      id: 'ari:cloud:jira::issue/10104',
      title: 'SHIP-104: Resolve conflicting session storage strategy for Gateway v2',
      status: 'In Progress',
      nodeType: 'JiraWorkItem',
      url: 'https://demo.atlassian.net/browse/SHIP-104',
    },
  ],
  recentlyViewed: [
    {
      id: 'ari:cloud:confluence::page/88001',
      title: 'ADR-002: Stateless Edge JWT Authentication Architecture',
      nodeType: 'ConfluencePage',
      url: 'https://demo.atlassian.net/wiki/spaces/ENG/pages/88001',
    },
  ],
  pullRequests: [
    {
      id: 'pr-gateway-214',
      title: 'PR #214: feat(gateway): add Redis session middleware check (conflicts with ADR-002)',
      status: 'Open',
      nodeType: 'PullRequest',
    },
  ],
  teams: [
    { id: 'team-platform', name: 'Core Platform & Edge Security' },
    { id: 'team-context', name: 'Context Intelligence Squad' },
  ],
  linkedPages: [
    {
      id: 'ari:cloud:confluence::page/88003',
      title: 'RFC-014: Multi-Tenant Context Partitioning & KVS Design',
      nodeType: 'ConfluencePage',
    },
  ],
  pageContributors: [
    { id: 'u1', name: 'Aarav Mehta' },
    { id: 'u2', name: 'Elena Rostova' },
    { id: 'u3', name: 'Marcus Vance' },
  ],
  sources: [
    {
      type: 'teamwork_graph',
      id: 'twg-demo',
      title: 'Teamwork Graph Curated Relationship Model',
    },
  ],
};

function detectPreviewConflicts(decisions: DecisionRecord[], proposed?: string): DecisionConflict[] {
  const conflicts: DecisionConflict[] = [];
  const active = decisions.filter((d) => d.status !== 'superseded');

  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      const ta = `${a.title} ${a.rationale} ${a.tags.join(' ')}`.toLowerCase();
      const tb = `${b.title} ${b.rationale} ${b.tags.join(' ')}`.toLowerCase();
      const conflictPair =
        (ta.includes('stateless') && tb.includes('stateful')) ||
        (tb.includes('stateless') && ta.includes('stateful'));
      if (conflictPair) {
        conflicts.push({
          id: `conflict-${a.id}-${b.id}`,
          decisionA: a,
          decisionB: b,
          conflictType: 'opposing_decisions',
          severity: 'high',
          reason: `Stateless JWT authentication conflicts with stateful centralized session storage (${a.id} [${a.status}] vs ${b.id} [${b.status}]).`,
          matchedTerms: ['stateless', 'jwt', 'stateful', 'redis'],
          sources: [a.source, b.source],
        });
      }
    }
  }

  if (proposed && proposed.trim()) {
    const p = proposed.toLowerCase();
    for (const d of active) {
      const td = `${d.title} ${d.rationale}`.toLowerCase();
      if ((td.includes('stateless') && (p.includes('redis') || p.includes('stateful') || p.includes('session'))) ||
          (td.includes('async') && p.includes('synchronous'))) {
        conflicts.push({
          id: `proposed-${d.id}`,
          decisionA: d,
          conflictType: 'proposed_change_conflict',
          severity: 'critical',
          reason: `Proposed change conflicts with ${d.id} ("${d.title}").`,
          matchedTerms: ['architecture-conflict'],
          sources: [d.source],
        });
      }
    }
  }
  return conflicts;
}

function buildPreviewDependencies(targetKey: string): DependencyAnalysis {
  const nodes = PREVIEW_ISSUES.map((i) => ({
    key: i.key,
    summary: i.summary,
    status: i.status,
    statusCategory: i.statusCategory,
    priority: i.priority,
    assignee: i.assignee,
    projectKey: i.projectKey,
    url: i.url,
  }));

  const edges: DependencyAnalysis['edges'] = [
    {
      from: 'SHIP-104',
      to: 'SHIP-101',
      relation: 'blocks',
      source: { type: 'jira_issue', id: 'SHIP-104', title: 'SHIP-104 blocks SHIP-101' },
    },
    {
      from: 'SHIP-101',
      to: 'SHIP-102',
      relation: 'blocks',
      source: { type: 'jira_issue', id: 'SHIP-101', title: 'SHIP-101 blocks SHIP-102' },
    },
    {
      from: 'SHIP-102',
      to: 'SHIP-106',
      relation: 'blocks',
      source: { type: 'jira_issue', id: 'SHIP-102', title: 'SHIP-102 blocks SHIP-106' },
    },
    {
      from: 'SHIP-103',
      to: 'SHIP-107',
      relation: 'relates_to',
      source: { type: 'jira_issue', id: 'SHIP-103', title: 'SHIP-103 relates to SHIP-107' },
    },
  ];

  const isIssue = targetKey.includes('-');
  const upstreamBlockers = isIssue
    ? nodes.filter((n) =>
        edges.some((e) => e.relation === 'blocks' && e.to === targetKey && e.from === n.key) ||
        (targetKey === 'SHIP-102' && n.key === 'SHIP-104') ||
        (targetKey === 'SHIP-106' && (n.key === 'SHIP-101' || n.key === 'SHIP-104'))
      )
    : nodes.filter((n) => ['SHIP-104', 'SHIP-101', 'SHIP-102'].includes(n.key));

  const downstreamDependents = isIssue
    ? nodes.filter((n) =>
        edges.some((e) => e.relation === 'blocks' && e.from === targetKey && e.to === n.key) ||
        (targetKey === 'SHIP-104' && (n.key === 'SHIP-102' || n.key === 'SHIP-106')) ||
        (targetKey === 'SHIP-101' && n.key === 'SHIP-106')
      )
    : nodes.filter((n) => ['SHIP-101', 'SHIP-102', 'SHIP-106'].includes(n.key));

  return {
    targetKey,
    nodes,
    edges,
    upstreamBlockers,
    downstreamDependents,
    cycles: [],
    missingLinks: [
      {
        issueKey: 'SHIP-103',
        hint: 'SHIP-103 mentions "Needs coordination with Search Indexing service" without a formal blocking Jira link.',
        source: { type: 'jira_issue', id: 'SHIP-103', title: 'SHIP-103 description' },
      },
    ],
    summary: isIssue
      ? `${targetKey} has ${upstreamBlockers.length} upstream blocker(s) and ${downstreamDependents.length} downstream dependent(s).`
      : `Project SHIP has 3 active blocking dependency edges and 1 unlinked dependency hint.`,
    sources: edges.map((e) => e.source),
  };
}

function buildPreviewRisks(): EngineeringRisk[] {
  const docs = PREVIEW_DOCS.map((d) => ({
    ...d,
    isStale: d.ageDays >= previewSettings.staleDocThresholdDays,
  }));
  const risks: EngineeringRisk[] = [
    {
      id: 'risk-blocker-SHIP-101',
      category: 'blocker',
      severity: 'critical',
      title: 'SHIP-101 is blocked by SHIP-104',
      explanation:
        'Unify Edge Gateway OAuth2 token validation across microservices (Highest priority) is blocked by unresolved session storage conflict.',
      evidence: 'Inward blocking link: SHIP-104 [In Progress].',
      sources: [
        { type: 'jira_issue', id: 'SHIP-101', title: 'SHIP-101: Unify Edge Gateway OAuth2', url: 'https://demo.atlassian.net/browse/SHIP-101' },
        { type: 'jira_issue', id: 'SHIP-104', title: 'SHIP-104: Resolve conflicting session storage', url: 'https://demo.atlassian.net/browse/SHIP-104' },
      ],
      recommendedAction: 'Prioritize resolving SHIP-104 and reconcile Gateway v2 session architecture.',
      affectedIssueKeys: ['SHIP-101', 'SHIP-104'],
    },
    {
      id: 'risk-blocker-SHIP-106',
      category: 'blocker',
      severity: 'critical',
      title: 'SHIP-106 is blocked by SHIP-102',
      explanation:
        'Launch enterprise customer pilot onboarding portal cannot start until multi-tenant isolation ships.',
      evidence: 'Inward blocking link: SHIP-102 [To Do].',
      sources: [
        { type: 'jira_issue', id: 'SHIP-106', title: 'SHIP-106: Launch enterprise customer pilot', url: 'https://demo.atlassian.net/browse/SHIP-106' },
      ],
      recommendedAction: 'Unblock SHIP-101 and assign multi-tenant verification milestones on SHIP-102.',
      affectedIssueKeys: ['SHIP-106', 'SHIP-102'],
    },
    {
      id: 'risk-conflict-dec',
      category: 'conflicting_decision',
      severity: 'high',
      title: 'Architectural decision conflict: DEC-002 vs DEC-004',
      explanation:
        'Stateless JWT authentication (DEC-002) conflicts with proposed stateful Redis session lookup (DEC-004) in Authentication & Gateway.',
      evidence: 'Conflicting terms: stateless, jwt vs stateful, redis.',
      sources: [
        { type: 'decision_record', id: 'DEC-002', title: 'DEC-002: Stateless Edge JWT' },
        { type: 'decision_record', id: 'DEC-004', title: 'DEC-004: Stateful Redis Session' },
      ],
      recommendedAction: 'Hold ADR reconciliation review between Aarav Mehta and Marcus Vance.',
      affectedIssueKeys: ['SHIP-101', 'SHIP-104'],
    },
    {
      id: 'risk-ownership-SHIP-103',
      category: 'ownership_gap',
      severity: 'high',
      title: 'Ownership gap: SHIP-103 has no assignee',
      explanation: 'Migrate event ingestion pipeline to asynchronous Forge Queue consumer is In Progress without an assignee.',
      evidence: 'Jira assignee is null while status is In Progress.',
      sources: [{ type: 'jira_issue', id: 'SHIP-103', title: 'SHIP-103: Async Forge Queue migration' }],
      recommendedAction: 'Assign an engineering owner to SHIP-103 during triage.',
      affectedIssueKeys: ['SHIP-103'],
    },
    {
      id: 'risk-missing-SHIP-103',
      category: 'missing_dependency',
      severity: 'medium',
      title: 'Untracked dependency reference in SHIP-103',
      explanation: 'Description references coordination with Search Indexing service without an explicit Jira link.',
      evidence: 'Detected phrase "Needs coordination with" without blocking link.',
      sources: [{ type: 'jira_issue', id: 'SHIP-103', title: 'SHIP-103 description' }],
      recommendedAction: 'Link the Search Indexing epic or story explicitly to SHIP-103.',
      affectedIssueKeys: ['SHIP-103'],
    },
  ];

  for (const doc of docs) {
    if (doc.isStale) {
      risks.push({
        id: `risk-stale-${doc.id}`,
        category: 'stale_documentation',
        severity: 'high',
        title: `Stale Confluence documentation: "${doc.title}" (${doc.ageDays}d old)`,
        explanation: `Page untouched for ${doc.ageDays} days while linked Jira issues (${doc.linkedIssueKeys.join(', ')}) remain active.`,
        evidence: `Exceeds ${previewSettings.staleDocThresholdDays}-day freshness threshold.`,
        sources: [{ type: 'confluence_page', id: doc.id, title: doc.title, url: doc.url }],
        recommendedAction: `Review and update "${doc.title}" before release sign-off.`,
        affectedIssueKeys: doc.linkedIssueKeys,
      });
    }
  }
  return risks;
}

function buildPreviewConfidence(risks: EngineeringRisk[]): DeliveryConfidenceReport {
  const blockers = risks.filter((r) => r.category === 'blocker').length;
  const conflicts = risks.filter((r) => r.category === 'conflicting_decision').length;
  const deps = risks.filter((r) => r.category === 'missing_dependency').length;
  const stale = risks.filter((r) => r.category === 'stale_documentation').length;
  const owners = risks.filter((r) => r.category === 'ownership_gap').length;

  const deductions = [
    {
      category: 'blocker',
      label: 'Open Blockers',
      count: blockers,
      pointsPerItem: 12,
      cappedMaxDeduction: 30,
      actualDeduction: Math.min(blockers * 12, 30),
      rationale: 'Each unresolved blocker directly halts downstream execution (-12 pts each, max -30).',
    },
    {
      category: 'conflicting_decision',
      label: 'Conflicting Decisions',
      count: conflicts,
      pointsPerItem: 15,
      cappedMaxDeduction: 25,
      actualDeduction: Math.min(conflicts * 15, 25),
      rationale: 'Architectural contradictions create rework risk across teams (-15 pts each, max -25).',
    },
    {
      category: 'missing_dependency',
      label: 'Dependency & Cycle Risks',
      count: deps,
      pointsPerItem: 8,
      cappedMaxDeduction: 20,
      actualDeduction: Math.min(deps * 8, 20),
      rationale: 'Untracked or circular dependencies obscure critical path slippage (-8 pts each, max -20).',
    },
    {
      category: 'stale_documentation',
      label: 'Stale Documentation',
      count: stale,
      pointsPerItem: 5,
      cappedMaxDeduction: 15,
      actualDeduction: Math.min(stale * 5, 15),
      rationale: 'Outdated Confluence specs linked to active work increase implementation drift (-5 pts each, max -15).',
    },
    {
      category: 'ownership_gap',
      label: 'Ownership Gaps',
      count: owners,
      pointsPerItem: 6,
      cappedMaxDeduction: 15,
      actualDeduction: Math.min(owners * 6, 15),
      rationale: 'Unassigned active work lacks clear accountability (-6 pts each, max -15).',
    },
  ];
  const totalDeduction = deductions.reduce((s, d) => s + d.actualDeduction, 0);
  const score = Math.max(0, 100 - totalDeduction);
  const band = score < 45 ? 'Critical' : score < 65 ? 'At Risk' : score < 85 ? 'Watch' : 'Healthy';

  return {
    score,
    band,
    methodologySummary: `Score = 100 - ${totalDeduction} = ${score}/100 derived deterministically from observed blockers, conflicts, dependencies, stale docs, and ownership gaps.`,
    disclaimer:
      'Deterministic operational health index based on current workspace signals. Not a statistically validated probability of delivery success.',
    deductions,
    metrics: {
      openBlockers: blockers,
      dependencyRisks: deps,
      staleDocsCount: stale,
      decisionConflicts: conflicts,
      ownershipGaps: owners,
      unresolvedHighPriority: 1,
    },
  };
}

export async function invokeLocalPreview<T>(
  key: string,
  payload: Record<string, unknown>
): Promise<T> {
  const risks = buildPreviewRisks();
  const confidence = buildPreviewConfidence(risks);
  const conflicts = detectPreviewConflicts(previewDecisions);

  switch (key) {
    case 'getProjects':
      return {
        projects: [{ key: 'SHIP', name: 'ShipMind Core Platform (Demo Workspace)', id: 'demo-ship' }],
        dataMode: 'demo',
      } as T;

    case 'getProjectIntelligence': {
      const report: ProjectIntelligenceReport = {
        projectKey: 'SHIP',
        projectName: 'ShipMind Core Platform (Demo Workspace)',
        dataMode: 'demo',
        issues: PREVIEW_ISSUES,
        docs: PREVIEW_DOCS.map((d) => ({
          ...d,
          isStale: d.ageDays >= previewSettings.staleDocThresholdDays,
        })),
        decisions: previewDecisions,
        decisionConflicts: conflicts,
        risks,
        confidence,
        dependencies: buildPreviewDependencies('SHIP'),
        teamworkGraph: PREVIEW_TWG,
        recommendedActions: risks.slice(0, 5).map((r, i) => ({
          id: `act-${i + 1}`,
          title: r.recommendedAction,
          priority: r.severity,
          rationale: `${r.title} — ${r.evidence}`,
          targetIssueKey: r.affectedIssueKeys[0],
          actionType: r.category,
        })),
        generatedAt: new Date().toISOString(),
      };
      return report as T;
    }

    case 'investigateIssue': {
      const issueKey = String(payload.issueKey || 'SHIP-101').toUpperCase();
      const issue = PREVIEW_ISSUES.find((i) => i.key === issueKey);
      if (!issue) {
        throw new Error(`Issue "${issueKey}" not found in Demo Workspace.`);
      }
      const linkedKeys = new Set(issue.links.map((l) => l.targetKey));
      const relatedIssues = PREVIEW_ISSUES.filter((i) => linkedKeys.has(i.key));
      const relevantDocs = PREVIEW_DOCS.filter((d) => d.linkedIssueKeys.includes(issue.key));
      const relatedDecisions = previewDecisions.filter((d) =>
        d.linkedIssueKeys.includes(issue.key)
      );
      const issueConflicts = detectPreviewConflicts(relatedDecisions);
      const dependencies = buildPreviewDependencies(issue.key);
      const issueRisks = risks.filter((r) => r.affectedIssueKeys.includes(issue.key));

      const out: IssueContextReport = {
        issue,
        relatedIssues,
        relevantDocs,
        relatedDecisions,
        decisionConflicts: issueConflicts,
        dependencies,
        risks: issueRisks,
        teamworkGraph: PREVIEW_TWG,
        whyThisMatters: `${issue.key} ("${issue.summary}") is a ${issue.priority}-priority ${issue.issueType} in ${issue.projectKey}. It connects to ${dependencies.downstreamDependents.length} downstream item(s), has ${dependencies.upstreamBlockers.length} upstream blocker(s), and is governed by ${relatedDecisions.length} recorded decision(s).`,
        recommendedActions: issueRisks.map((r) => r.recommendedAction),
        sources: [
          { type: 'jira_issue', id: issue.key, title: `${issue.key}: ${issue.summary}`, url: issue.url },
          ...relevantDocs.map((d) => ({
            type: 'confluence_page' as const,
            id: d.id,
            title: d.title,
            url: d.url,
          })),
          ...relatedDecisions.map((d) => d.source),
        ],
        dataMode: 'demo',
        generatedAt: new Date().toISOString(),
      };
      return out as T;
    }

    case 'searchDecisions': {
      const q = String(payload.query || '').trim().toLowerCase();
      const proposed = typeof payload.proposedChange === 'string' ? payload.proposedChange : undefined;
      const filtered = q
        ? previewDecisions.filter((d) =>
            `${d.id} ${d.title} ${d.rationale} ${d.impactArea} ${d.linkedIssueKeys.join(' ')} ${d.tags.join(' ')}`
              .toLowerCase()
              .includes(q)
          )
        : previewDecisions;
      return {
        query: q,
        decisions: filtered,
        conflicts: detectPreviewConflicts(filtered.length ? filtered : previewDecisions, proposed),
        sources: filtered.map((d) => d.source),
      } as T;
    }

    case 'createDecision': {
      const title = String(payload.title || '').trim();
      const rationale = String(payload.rationale || '').trim();
      if (title.length < 4 || rationale.length < 10) {
        throw new Error('Decision title (>=4 chars) and rationale (>=10 chars) are required.');
      }
      const id = `DEC-${String(previewDecisions.length + 1).padStart(3, '0')}`;
      const issueKey = typeof payload.issueKey === 'string' && payload.issueKey.trim()
        ? [payload.issueKey.trim().toUpperCase()]
        : [];
      const record: DecisionRecord = {
        id,
        title,
        rationale,
        impactArea: String(payload.impactArea || 'Architecture'),
        status: (payload.status as DecisionRecord['status']) || 'accepted',
        owner: String(payload.owner || 'Engineering Lead'),
        linkedIssueKeys: issueKey,
        linkedPageIds: [],
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        dataMode: 'demo',
        source: { type: 'decision_record', id, title: `${id}: ${title}` },
      };
      previewDecisions = [record, ...previewDecisions];
      previewAuditLogs = [
        {
          id: `AUD-${Date.now()}`,
          timestamp: new Date().toISOString(),
          action: 'log_engineering_decision',
          actor: record.owner,
          target: id,
          status: 'success',
          detail: `Logged "${record.title}"`,
        },
        ...previewAuditLogs,
      ];
      return {
        decision: record,
        conflictsDetected: detectPreviewConflicts(previewDecisions, `${title} ${rationale}`),
      } as T;
    }

    case 'updateDecisionStatus': {
      const id = String(payload.id || '');
      const status = payload.status as DecisionRecord['status'];
      previewDecisions = previewDecisions.map((d) =>
        d.id === id ? { ...d, status, updatedAt: new Date().toISOString() } : d
      );
      const updated = previewDecisions.find((d) => d.id === id);
      return { decision: updated } as T;
    }

    case 'explainDependencies':
      return {
        targetKey: String(payload.targetKey || 'SHIP').toUpperCase(),
        dataMode: 'demo',
        dependencies: buildPreviewDependencies(String(payload.targetKey || 'SHIP').toUpperCase()),
      } as T;

    case 'generateReport': {
      const report: DeliveryReport = {
        projectKey: 'SHIP',
        projectName: 'ShipMind Core Platform (Demo Workspace)',
        dataMode: 'demo',
        executiveSummary: `Project SHIP holds a Delivery Confidence index of ${confidence.score}/100 (${confidence.band}) across ${PREVIEW_ISSUES.length} tracked issues with ${risks.length} risk findings and ${conflicts.length} active decision conflict(s).`,
        confidence,
        topRisks: risks.slice(0, 6),
        keyDecisions: previewDecisions,
        decisionConflicts: conflicts,
        dependencyHighlights: [buildPreviewDependencies('SHIP').summary],
        recommendedActions: risks.slice(0, 4).map((r) => r.recommendedAction),
        sources: risks.flatMap((r) => r.sources),
        generatedAt: new Date().toISOString(),
      };
      return report as T;
    }

    case 'getConfluencePageContext': {
      const pageId = String(payload.pageId || '88001');
      const page = PREVIEW_DOCS.find((d) => d.id === pageId) ?? PREVIEW_DOCS[0];
      const linkedDecisions = previewDecisions.filter(
        (d) =>
          d.linkedPageIds.includes(page.id) ||
          d.linkedIssueKeys.some((k) => page.linkedIssueKeys.includes(k))
      );
      return {
        page,
        linkedDecisions,
        conflicts: detectPreviewConflicts(linkedDecisions),
        linkedIssues: PREVIEW_ISSUES.filter((i) => page.linkedIssueKeys.includes(i.key)),
        teamworkGraph: PREVIEW_TWG,
        dataMode: 'demo',
      } as T;
    }

    case 'getSettings':
      return { settings: previewSettings, auditLogs: previewAuditLogs } as T;

    case 'saveSettings':
      previewSettings = { ...previewSettings, ...(payload as Partial<AppSettings>) };
      return { settings: previewSettings } as T;

    case 'seedDemoWorkspace':
      return { seededCount: previewDecisions.length } as T;

    case 'createMitigationTask': {
      if (!previewSettings.allowRovoWriteActions) {
        previewAuditLogs = [
          {
            id: `AUD-${Date.now()}`,
            timestamp: new Date().toISOString(),
            action: 'create_mitigation_task',
            actor: 'demo-user',
            target: String(payload.projectKey || 'SHIP'),
            status: 'denied',
            detail: 'Blocked because Automated Write Actions are disabled in Settings.',
          },
          ...previewAuditLogs,
        ];
        throw new Error(
          'Automated write actions are disabled in SHIPMIND Settings. Enable "Allow authorized Rovo write actions" first.'
        );
      }
      const key = `${String(payload.projectKey || 'SHIP')}-${Math.floor(200 + Math.random() * 600)}`;
      previewAuditLogs = [
        {
          id: `AUD-${Date.now()}`,
          timestamp: new Date().toISOString(),
          action: 'create_mitigation_task',
          actor: 'demo-user',
          target: key,
          status: 'success',
          detail: `Preview-mode task ${key}: ${String(payload.summary || '')}`,
        },
        ...previewAuditLogs,
      ];
      return { key, id: key, url: `https://demo.atlassian.net/browse/${key}`, simulated: true } as T;
    }

    case 'askAgentAssistant': {
      const prompt = String(payload.prompt || '');
      const lower = prompt.toLowerCase();
      const match = prompt.match(/\b([A-Z][A-Z0-9_]{1,14}-\d{1,7})\b/i);
      const issueKey = match ? match[1].toUpperCase() : String(payload.issueKey || 'SHIP-101');

      if (lower.includes('decision') || lower.includes('why') || lower.includes('conflict')) {
        const res = await invokeLocalPreview<{ decisions: DecisionRecord[]; conflicts: DecisionConflict[]; sources: any[] }>(
          'searchDecisions',
          { query: issueKey, proposedChange: prompt }
        );
        return {
          answer: `Tool executed: find_related_decisions (${res.decisions.length} decisions, ${res.conflicts.length} conflict(s)).\n` +
            res.decisions.map((d) => `• ${d.id} [${d.status.toUpperCase()}]: ${d.title} (${d.owner})`).join('\n') +
            (res.conflicts.length ? `\n\nConflicts:\n${res.conflicts.map((c) => `• ${c.reason}`).join('\n')}` : ''),
          toolInvoked: 'find_related_decisions',
          evidenceSources: res.sources,
          structuredPayload: res,
        } as T;
      }

      if (lower.includes('depend')) {
        const deps = buildPreviewDependencies(issueKey);
        return {
          answer: `Tool executed: explain_dependencies.\n${deps.summary}\nUpstream: ${deps.upstreamBlockers.map((u) => u.key).join(', ') || 'None'}\nDownstream: ${deps.downstreamDependents.map((d) => d.key).join(', ') || 'None'}`,
          toolInvoked: 'explain_dependencies',
          evidenceSources: deps.sources,
          structuredPayload: deps,
        } as T;
      }

      if (match || lower.includes('issue') || lower.includes('context')) {
        const ctx = await invokeLocalPreview<IssueContextReport>('investigateIssue', { issueKey });
        return {
          answer: `Tool executed: investigate_issue_context (${ctx.issue.key}).\n${ctx.whyThisMatters}`,
          toolInvoked: 'investigate_issue_context',
          evidenceSources: ctx.sources,
          structuredPayload: ctx,
        } as T;
      }

      return {
        answer: `Tool executed: analyze_project_risk.\nDelivery Confidence: ${confidence.score}/100 (${confidence.band}).\n${confidence.methodologySummary}`,
        toolInvoked: 'analyze_project_risk',
        evidenceSources: risks.flatMap((r) => r.sources),
        structuredPayload: { confidence, risks },
      } as T;
    }

    default:
      throw new Error(`Unknown resolver key: ${key}`);
  }
}
