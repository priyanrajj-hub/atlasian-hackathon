export type DataMode = 'live' | 'demo';

export type ScreenId =
  | 'dashboard'
  | 'projects'
  | 'investigate'
  | 'risks'
  | 'decisions'
  | 'dependencies'
  | 'agent'
  | 'reports'
  | 'settings';

export interface EvidenceSource {
  type: 'jira_issue' | 'confluence_page' | 'decision_record' | 'teamwork_graph' | 'demo_seed';
  id: string;
  title: string;
  url?: string;
  excerpt?: string;
}

export interface DecisionRecord {
  id: string;
  title: string;
  rationale: string;
  impactArea: string;
  status: 'accepted' | 'proposed' | 'superseded' | 'conflicting';
  owner: string;
  linkedIssueKeys: string[];
  linkedPageIds: string[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  dataMode: DataMode;
  source: EvidenceSource;
}

export interface DecisionConflict {
  id: string;
  decisionA: DecisionRecord;
  decisionB?: DecisionRecord;
  conflictType: string;
  severity: 'critical' | 'high' | 'medium';
  reason: string;
  matchedTerms: string[];
  sources: EvidenceSource[];
}

export interface JiraIssueLink {
  id: string;
  type: 'blocks' | 'is_blocked_by' | 'relates_to' | 'depends_on';
  direction: 'inward' | 'outward';
  targetKey: string;
  targetSummary: string;
  targetStatus: string;
  targetPriority?: string;
}

export interface JiraIssueSummary {
  key: string;
  id: string;
  summary: string;
  description: string;
  status: string;
  statusCategory: 'To Do' | 'In Progress' | 'Done';
  priority: 'Highest' | 'High' | 'Medium' | 'Low' | 'Lowest';
  issueType: string;
  projectKey: string;
  assignee: string | null;
  reporter: string | null;
  labels: string[];
  components: string[];
  createdAt: string;
  updatedAt: string;
  url: string;
  links: JiraIssueLink[];
}

export interface ConfluenceDocSummary {
  id: string;
  title: string;
  spaceKey: string;
  spaceName?: string;
  excerpt: string;
  author: string;
  lastUpdatedAt: string;
  ageDays: number;
  isStale: boolean;
  linkedIssueKeys: string[];
  tags: string[];
  url: string;
}

export interface DependencyNode {
  key: string;
  summary: string;
  status: string;
  statusCategory: 'To Do' | 'In Progress' | 'Done';
  priority: string;
  assignee: string | null;
  projectKey: string;
  url: string;
}

export interface DependencyEdge {
  from: string;
  to: string;
  relation: 'blocks' | 'depends_on' | 'relates_to';
  source: EvidenceSource;
}

export interface DependencyAnalysis {
  targetKey: string;
  nodes: DependencyNode[];
  edges: DependencyEdge[];
  upstreamBlockers: DependencyNode[];
  downstreamDependents: DependencyNode[];
  cycles: string[][];
  missingLinks: Array<{
    issueKey: string;
    hint: string;
    source: EvidenceSource;
  }>;
  summary: string;
  sources: EvidenceSource[];
}

export interface EngineeringRisk {
  id: string;
  category:
    | 'blocker'
    | 'missing_dependency'
    | 'conflicting_decision'
    | 'stale_documentation'
    | 'ownership_gap'
    | 'unresolved_work';
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  explanation: string;
  evidence: string;
  sources: EvidenceSource[];
  recommendedAction: string;
  affectedIssueKeys: string[];
}

export interface ConfidenceDeduction {
  category: string;
  label: string;
  count: number;
  pointsPerItem: number;
  cappedMaxDeduction: number;
  actualDeduction: number;
  rationale: string;
}

export interface DeliveryConfidenceReport {
  score: number;
  band: 'Healthy' | 'Watch' | 'At Risk' | 'Critical';
  methodologySummary: string;
  disclaimer: string;
  deductions: ConfidenceDeduction[];
  metrics: {
    openBlockers: number;
    dependencyRisks: number;
    staleDocsCount: number;
    decisionConflicts: number;
    ownershipGaps: number;
    unresolvedHighPriority: number;
  };
}

export interface TeamworkGraphWorkItem {
  id: string;
  title: string;
  status?: string;
  nodeType: string;
  url?: string;
  relation?: string;
}

export interface TeamworkGraphInsights {
  available: boolean;
  mode: 'live' | 'fallback' | 'unavailable';
  statusMessage: string;
  curatedQueriesUsed: string[];
  assignedWorkItems: TeamworkGraphWorkItem[];
  recentlyViewed: TeamworkGraphWorkItem[];
  pullRequests: TeamworkGraphWorkItem[];
  teams: Array<{ id: string; name: string }>;
  linkedPages: TeamworkGraphWorkItem[];
  pageContributors: Array<{ id: string; name: string }>;
  sources: EvidenceSource[];
}

export interface IssueContextReport {
  issue: JiraIssueSummary;
  relatedIssues: JiraIssueSummary[];
  relevantDocs: ConfluenceDocSummary[];
  relatedDecisions: DecisionRecord[];
  decisionConflicts: DecisionConflict[];
  dependencies: DependencyAnalysis;
  risks: EngineeringRisk[];
  teamworkGraph: TeamworkGraphInsights;
  whyThisMatters: string;
  recommendedActions: string[];
  sources: EvidenceSource[];
  dataMode: DataMode;
  generatedAt: string;
}

export interface ProjectIntelligenceReport {
  projectKey: string;
  projectName: string;
  dataMode: DataMode;
  issues: JiraIssueSummary[];
  docs: ConfluenceDocSummary[];
  decisions: DecisionRecord[];
  decisionConflicts: DecisionConflict[];
  risks: EngineeringRisk[];
  confidence: DeliveryConfidenceReport;
  dependencies: DependencyAnalysis;
  teamworkGraph: TeamworkGraphInsights;
  recommendedActions: Array<{
    id: string;
    title: string;
    priority: 'critical' | 'high' | 'medium' | 'low';
    rationale: string;
    targetIssueKey?: string;
    actionType: string;
  }>;
  generatedAt: string;
}

export interface DeliveryReport {
  projectKey: string;
  projectName: string;
  dataMode: DataMode;
  executiveSummary: string;
  confidence: DeliveryConfidenceReport;
  topRisks: EngineeringRisk[];
  keyDecisions: DecisionRecord[];
  decisionConflicts: DecisionConflict[];
  dependencyHighlights: string[];
  recommendedActions: string[];
  sources: EvidenceSource[];
  generatedAt: string;
}

export interface AppSettings {
  defaultProjectKey: string;
  staleDocThresholdDays: number;
  enableDemoFallback: boolean;
  allowRovoWriteActions: boolean;
  authorizedWriteProjects: string[];
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  actor: string;
  target: string;
  status: 'success' | 'denied' | 'error';
  detail: string;
}

export interface BootContext {
  moduleKey: string;
  issueKey?: string;
  projectKey?: string;
  confluencePageId?: string;
  cloudId: string | null;
  accountId: string | null;
  isForgeIframe: boolean;
}
