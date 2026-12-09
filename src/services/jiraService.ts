import api, { route } from '@forge/api';
import type { JiraIssueLink, JiraIssueSummary } from '../types/domain';
import { sanitizeUntrustedText } from '../utils/security';

export interface JiraProjectSummary {
  key: string;
  name: string;
  id: string;
  projectTypeKey?: string;
}

interface RawAdfNode {
  type?: string;
  text?: string;
  content?: RawAdfNode[];
}

export function extractAdfPlainText(node: unknown): string {
  if (!node) return '';
  if (typeof node === 'string') return sanitizeUntrustedText(node, 4000);
  if (typeof node !== 'object') return '';

  const adf = node as RawAdfNode;
  const parts: string[] = [];
  if (typeof adf.text === 'string') {
    parts.push(adf.text);
  }
  if (Array.isArray(adf.content)) {
    for (const child of adf.content) {
      const childText = extractAdfPlainText(child);
      if (childText) parts.push(childText);
    }
  }
  return sanitizeUntrustedText(parts.join(' ').replace(/\s+/g, ' '), 4000);
}

function mapLinkType(
  rawTypeName: string,
  direction: 'inward' | 'outward'
): JiraIssueLink['type'] {
  const lower = rawTypeName.toLowerCase();
  if (lower.includes('block')) {
    return direction === 'outward' ? 'blocks' : 'is_blocked_by';
  }
  if (lower.includes('depend')) {
    return 'depends_on';
  }
  return 'relates_to';
}

interface RawLinkedIssueRef {
  key: string;
  fields?: {
    summary?: string;
    status?: { name?: string };
    priority?: { name?: string };
  };
}

interface RawJiraIssueLink {
  id?: string;
  type?: {
    name?: string;
    outward?: string;
    inward?: string;
  };
  outwardIssue?: RawLinkedIssueRef;
  inwardIssue?: RawLinkedIssueRef;
}

interface RawJiraComponent {
  name?: string;
}

interface RawJiraIssue {
  id?: string | number;
  key: string;
  self?: string;
  fields?: {
    summary?: string;
    description?: unknown;
    status?: {
      name?: string;
      statusCategory?: { name?: string };
    };
    priority?: { name?: string };
    issuetype?: { name?: string };
    project?: { key?: string };
    assignee?: { displayName?: string };
    reporter?: { displayName?: string };
    labels?: unknown[];
    components?: RawJiraComponent[];
    created?: string;
    updated?: string;
    duedate?: string | null;
    issuelinks?: RawJiraIssueLink[];
  };
}

interface RawJiraProject {
  id: string | number;
  key: string;
  name?: string;
  projectTypeKey?: string;
}

function mapRawIssue(raw: RawJiraIssue, siteOrigin: string): JiraIssueSummary {
  const fields = raw.fields ?? {};
  const statusName = String(fields.status?.name ?? 'To Do');
  const rawCategory = String(fields.status?.statusCategory?.name ?? 'To Do');
  const statusCategory: JiraIssueSummary['statusCategory'] =
    rawCategory === 'Done' || rawCategory === 'In Progress' ? rawCategory : 'To Do';

  const rawPriority = String(fields.priority?.name ?? 'Medium');
  const validPriorities = ['Highest', 'High', 'Medium', 'Low', 'Lowest'] as const;
  const priority = (validPriorities.includes(rawPriority as (typeof validPriorities)[number])
    ? rawPriority
    : 'Medium') as JiraIssueSummary['priority'];

  const links: JiraIssueLink[] = [];
  if (Array.isArray(fields.issuelinks)) {
    for (const l of fields.issuelinks) {
      if (l.outwardIssue) {
        links.push({
          id: String(l.id ?? `${raw.key}-out-${l.outwardIssue.key}`),
          type: mapLinkType(String(l.type?.outward ?? l.type?.name ?? 'relates'), 'outward'),
          direction: 'outward',
          targetKey: String(l.outwardIssue.key),
          targetSummary: sanitizeUntrustedText(l.outwardIssue.fields?.summary ?? '', 200),
          targetStatus: String(l.outwardIssue.fields?.status?.name ?? 'Unknown'),
          targetPriority: l.outwardIssue.fields?.priority?.name,
        });
      }
      if (l.inwardIssue) {
        links.push({
          id: String(l.id ?? `${raw.key}-in-${l.inwardIssue.key}`),
          type: mapLinkType(String(l.type?.inward ?? l.type?.name ?? 'relates'), 'inward'),
          direction: 'inward',
          targetKey: String(l.inwardIssue.key),
          targetSummary: sanitizeUntrustedText(l.inwardIssue.fields?.summary ?? '', 200),
          targetStatus: String(l.inwardIssue.fields?.status?.name ?? 'Unknown'),
          targetPriority: l.inwardIssue.fields?.priority?.name,
        });
      }
    }
  }

  const key = String(raw.key);
  const projectKey = String(fields.project?.key ?? key.split('-')[0] ?? 'UNKNOWN');

  return {
    key,
    id: String(raw.id ?? key),
    summary: sanitizeUntrustedText(fields.summary ?? key, 300),
    description: extractAdfPlainText(fields.description),
    status: statusName,
    statusCategory,
    priority,
    issueType: String(fields.issuetype?.name ?? 'Task'),
    projectKey,
    assignee: fields.assignee?.displayName
      ? sanitizeUntrustedText(fields.assignee.displayName, 100)
      : null,
    reporter: fields.reporter?.displayName
      ? sanitizeUntrustedText(fields.reporter.displayName, 100)
      : null,
    labels: Array.isArray(fields.labels)
      ? fields.labels.map((lb: unknown) => sanitizeUntrustedText(lb, 50)).filter(Boolean)
      : [],
    components: Array.isArray(fields.components)
      ? fields.components
          .map((c) => sanitizeUntrustedText(c?.name ?? '', 60))
          .filter(Boolean)
      : [],
    createdAt: String(fields.created ?? new Date().toISOString()),
    updatedAt: String(fields.updated ?? new Date().toISOString()),
    dueDate: fields.duedate ? String(fields.duedate) : null,
    url: `${siteOrigin}/browse/${key}`,
    links,
  };
}

export async function fetchJiraProjects(): Promise<JiraProjectSummary[]> {
  const response = await api.asUser().requestJira(route`/rest/api/3/project/search?maxResults=25`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Jira project search failed (${response.status})`);
  }
  const data = (await response.json()) as { values?: RawJiraProject[] };
  return (data.values ?? []).map((p) => ({
    key: String(p.key),
    name: sanitizeUntrustedText(p.name ?? p.key, 120),
    id: String(p.id),
    projectTypeKey: p.projectTypeKey ? String(p.projectTypeKey) : undefined,
  }));
}

export async function fetchJiraProjectIssues(
  projectKey: string,
  maxResults = 40
): Promise<JiraIssueSummary[]> {
  const jql = `project = "${projectKey}" ORDER BY updated DESC`;
  const response = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      jql,
      maxResults,
      fields: [
        'summary',
        'description',
        'status',
        'priority',
        'issuetype',
        'project',
        'assignee',
        'reporter',
        'labels',
        'components',
        'created',
        'updated',
        'duedate',
        'issuelinks',
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Jira JQL search failed (${response.status})`);
  }

  const data = (await response.json()) as { issues?: RawJiraIssue[] };
  return (data.issues ?? []).map((raw) => {
    const selfUrl = typeof raw.self === 'string' ? raw.self : 'https://atlassian.net';
    let origin = 'https://atlassian.net';
    try {
      origin = new URL(selfUrl).origin;
    } catch {
      origin = 'https://atlassian.net';
    }
    return mapRawIssue(raw, origin);
  });
}

export async function fetchJiraIssue(issueKey: string): Promise<JiraIssueSummary> {
  const fields =
    'summary,description,status,priority,issuetype,project,assignee,reporter,labels,components,created,updated,duedate,issuelinks';
  const response = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${issueKey}?fields=${fields}`, {
      headers: { Accept: 'application/json' },
    });

  if (!response.ok) {
    throw new Error(`Jira issue lookup for ${issueKey} failed (${response.status})`);
  }

  const raw = (await response.json()) as RawJiraIssue;
  let origin = 'https://atlassian.net';
  try {
    if (typeof raw.self === 'string') {
      origin = new URL(raw.self).origin;
    }
  } catch {
    origin = 'https://atlassian.net';
  }
  return mapRawIssue(raw, origin);
}

export async function createJiraMitigationIssue(params: {
  projectKey: string;
  summary: string;
  rationale: string;
}): Promise<{ key: string; id: string; url: string }> {
  const response = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        project: { key: params.projectKey },
        summary: params.summary,
        issuetype: { name: 'Task' },
        labels: ['shipmind-mitigation'],
        description: {
          type: 'doc',
          version: 1,
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: `Created via SHIPMIND AI Risk Mitigation.\n\nEvidence & Context:\n${params.rationale}`,
                },
              ],
            },
          ],
        },
      },
    }),
  });

  if (!response.ok) {
    const bodyText = await response.text();
    throw new Error(`Failed to create Jira mitigation issue (${response.status}): ${sanitizeUntrustedText(bodyText, 200)}`);
  }

  const created = (await response.json()) as { id: string; key: string; self?: string };
  let origin = 'https://atlassian.net';
  try {
    if (created.self) origin = new URL(created.self).origin;
  } catch {
    origin = 'https://atlassian.net';
  }
  return {
    id: created.id,
    key: created.key,
    url: `${origin}/browse/${created.key}`,
  };
}
