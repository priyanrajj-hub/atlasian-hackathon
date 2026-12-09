import api from '@forge/api';
import { DEMO_TEAMWORK_GRAPH } from '../data/demoWorkspace';
import type {
  EvidenceSource,
  TeamworkGraphInsights,
  TeamworkGraphWorkItem,
} from '../types/domain';
import { sanitizeUntrustedText } from '../utils/security';

const USER_ASSIGNED_WORK_QUERY = `
  query shipmind_userAssignedWork($userId: ID!) {
    atlassianUserAssignedJiraWorkItems(userId: $userId, first: 15) {
      edges {
        node {
          ... on JiraWorkItem {
            id
            key
            summary
            status {
              name
            }
          }
        }
      }
    }
  }
`;

const USER_RECENT_WORK_QUERY = `
  query shipmind_userRecentlyViewed($userId: ID!) {
    atlassianUserRecentlyViewed(userId: $userId, since: "P14D", first: 15) {
      edges {
        node {
          __typename
          ... on JiraWorkItem {
            id
            key
            summary
          }
          ... on ConfluencePage {
            id
            title
          }
        }
      }
    }
  }
`;

const USER_TEAMS_QUERY = `
  query shipmind_userTeams($userId: ID!) {
    atlassianUserInTeams(userId: $userId, first: 10) {
      edges {
        node {
          ... on AtlassianTeam {
            id
            displayName
          }
        }
      }
    }
  }
`;

const USER_PULL_REQUESTS_QUERY = `
  query shipmind_userPullRequests($userId: ID!) {
    atlassianUserPullRequests(userId: $userId, since: "P30D", first: 10) {
      edges {
        node {
          id
        }
      }
    }
  }
`;

const PAGE_LINKS_QUERY = `
  query shipmind_pageLinks($pageId: ID!) {
    confluencePageLinkedConfluencePages(id: $pageId, first: 10) {
      edges {
        node {
          ... on ConfluencePage {
            id
            title
          }
        }
      }
    }
    confluencePageContributors(id: $pageId, first: 10) {
      edges {
        node {
          ... on AtlassianUser {
            id
            accountId
          }
        }
      }
    }
  }
`;

interface TeamworkGraphNode {
  id?: string;
  key?: string;
  summary?: string;
  title?: string;
  displayName?: string;
  name?: string;
  accountId?: string;
  __typename?: string;
  status?: { name?: string } | string;
}

interface TeamworkGraphConnection {
  edges?: Array<{ node?: TeamworkGraphNode }>;
}

type TeamworkGraphQueryData = Record<string, TeamworkGraphConnection | undefined>;

async function runCuratedQuery(
  query: string,
  variables: Record<string, unknown>
): Promise<{ ok: boolean; data?: TeamworkGraphQueryData; error?: string }> {
  try {
    const res = await api.asUser().requestTeamworkGraph(query, variables);
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const json = (await res.json()) as {
      data?: TeamworkGraphQueryData;
      errors?: Array<{ message?: string }>;
    };
    if (json.errors && json.errors.length > 0) {
      return {
        ok: false,
        error: sanitizeUntrustedText(json.errors[0]?.message ?? 'GraphQL error', 160),
      };
    }
    return { ok: true, data: json.data ?? {} };
  } catch (err) {
    return {
      ok: false,
      error: sanitizeUntrustedText(err instanceof Error ? err.message : String(err), 160),
    };
  }
}

export async function fetchTeamworkGraphInsights(params: {
  accountId?: string;
  cloudId?: string;
  confluencePageId?: string;
  allowDemoFallback: boolean;
}): Promise<TeamworkGraphInsights> {
  const { accountId, confluencePageId, allowDemoFallback } = params;

  if (!accountId) {
    if (allowDemoFallback) {
      return DEMO_TEAMWORK_GRAPH;
    }
    return {
      available: false,
      mode: 'unavailable',
      statusMessage: 'No authenticated Atlassian user context available for Teamwork Graph query.',
      curatedQueriesUsed: [],
      assignedWorkItems: [],
      recentlyViewed: [],
      pullRequests: [],
      teams: [],
      linkedPages: [],
      pageContributors: [],
      sources: [],
    };
  }

  const userAri = accountId.startsWith('ari:')
    ? accountId
    : `ari:cloud:identity::user/${accountId}`;

  const curatedQueriesUsed: string[] = [];
  const errors: string[] = [];
  const assignedWorkItems: TeamworkGraphWorkItem[] = [];
  const recentlyViewed: TeamworkGraphWorkItem[] = [];
  const pullRequests: TeamworkGraphWorkItem[] = [];
  const teams: Array<{ id: string; name: string }> = [];
  const linkedPages: TeamworkGraphWorkItem[] = [];
  const pageContributors: Array<{ id: string; name: string }> = [];
  const sources: EvidenceSource[] = [];

  const [assignedRes, recentRes, teamsRes, prRes] = await Promise.all([
    runCuratedQuery(USER_ASSIGNED_WORK_QUERY, { userId: userAri }),
    runCuratedQuery(USER_RECENT_WORK_QUERY, { userId: userAri }),
    runCuratedQuery(USER_TEAMS_QUERY, { userId: userAri }),
    runCuratedQuery(USER_PULL_REQUESTS_QUERY, { userId: userAri }),
  ]);

  if (assignedRes.ok && assignedRes.data?.atlassianUserAssignedJiraWorkItems?.edges) {
    curatedQueriesUsed.push('atlassianUserAssignedJiraWorkItems');
    for (const edge of assignedRes.data.atlassianUserAssignedJiraWorkItems.edges) {
      const node = edge?.node;
      if (node?.id) {
        const label =
          node.key && node.summary
            ? `${node.key}: ${node.summary}`
            : (node.summary ?? node.title ?? node.key ?? node.id);
        assignedWorkItems.push({
          id: String(node.id),
          title: sanitizeUntrustedText(label, 180),
          status:
            typeof node.status === 'object'
              ? node.status?.name
              : node.status
                ? String(node.status)
                : undefined,
          nodeType: 'JiraWorkItem',
          relation: 'assigned_to_user',
        });
      }
    }
  } else if (assignedRes.error) {
    errors.push(`atlassianUserAssignedJiraWorkItems: ${assignedRes.error}`);
  }

  if (recentRes.ok && recentRes.data?.atlassianUserRecentlyViewed?.edges) {
    curatedQueriesUsed.push('atlassianUserRecentlyViewed');
    for (const edge of recentRes.data.atlassianUserRecentlyViewed.edges) {
      const node = edge?.node;
      if (node?.id) {
        const label =
          node.key && node.summary
            ? `${node.key}: ${node.summary}`
            : (node.summary ?? node.title ?? node.key ?? node.id);
        recentlyViewed.push({
          id: String(node.id),
          title: sanitizeUntrustedText(label, 180),
          nodeType: node.__typename === 'ConfluencePage' ? 'ConfluencePage' : 'JiraWorkItem',
          relation: 'recently_viewed',
        });
      }
    }
  } else if (recentRes.error) {
    errors.push(`atlassianUserRecentlyViewed: ${recentRes.error}`);
  }

  if (teamsRes.ok && teamsRes.data?.atlassianUserInTeams?.edges) {
    curatedQueriesUsed.push('atlassianUserInTeams');
    for (const edge of teamsRes.data.atlassianUserInTeams.edges) {
      const node = edge?.node;
      if (node?.id) {
        teams.push({
          id: String(node.id),
          name: sanitizeUntrustedText(node.displayName ?? node.id, 100),
        });
      }
    }
  } else if (teamsRes.error) {
    errors.push(`atlassianUserInTeams: ${teamsRes.error}`);
  }

  if (prRes.ok && prRes.data?.atlassianUserPullRequests?.edges) {
    curatedQueriesUsed.push('atlassianUserPullRequests');
    for (const edge of prRes.data.atlassianUserPullRequests.edges) {
      const node = edge?.node;
      if (node?.id) {
        pullRequests.push({
          id: String(node.id),
          title: sanitizeUntrustedText(node.title ?? node.id, 180),
          status: node.status ? String(node.status) : undefined,
          nodeType: 'PullRequest',
          relation: 'pull_request',
        });
      }
    }
  } else if (prRes.error) {
    errors.push(`atlassianUserPullRequests: ${prRes.error}`);
  }

  if (confluencePageId) {
    const pageAri = confluencePageId.startsWith('ari:')
      ? confluencePageId
      : `ari:cloud:confluence::page/${confluencePageId}`;
    const pageRes = await runCuratedQuery(PAGE_LINKS_QUERY, { pageId: pageAri });
    if (pageRes.ok && pageRes.data) {
      if (pageRes.data.confluencePageLinkedConfluencePages?.edges) {
        curatedQueriesUsed.push('confluencePageLinkedConfluencePages');
        for (const edge of pageRes.data.confluencePageLinkedConfluencePages.edges) {
          const node = edge?.node;
          if (node?.id) {
            linkedPages.push({
              id: String(node.id),
              title: sanitizeUntrustedText(node.title ?? node.id, 180),
              nodeType: 'ConfluencePage',
              relation: 'linked_page',
            });
          }
        }
      }
      if (pageRes.data.confluencePageContributors?.edges) {
        curatedQueriesUsed.push('confluencePageContributors');
        for (const edge of pageRes.data.confluencePageContributors.edges) {
          const node = edge?.node;
          if (node?.id) {
            pageContributors.push({
              id: String(node.id),
              name: sanitizeUntrustedText(node.name ?? node.accountId ?? node.id, 100),
            });
          }
        }
      }
    } else if (pageRes.error) {
      errors.push(`confluencePageQueries: ${pageRes.error}`);
    }
  }

  if (curatedQueriesUsed.length > 0) {
    sources.push({
      type: 'teamwork_graph',
      id: 'twg-live-curated',
      title: `Teamwork Graph (${curatedQueriesUsed.length} curated queries)`,
      excerpt: `Live TWG nodes: ${assignedWorkItems.length} work items, ${recentlyViewed.length} recent items, ${teams.length} teams, ${pullRequests.length} PRs.`,
    });

    return {
      available: true,
      mode: 'live',
      statusMessage:
        errors.length > 0
          ? `Live Teamwork Graph connected (${curatedQueriesUsed.length} queries succeeded; ${errors.length} optional query unavailable on site).`
          : `Live Teamwork Graph connected via ${curatedQueriesUsed.length} curated GraphQL queries.`,
      curatedQueriesUsed,
      assignedWorkItems,
      recentlyViewed,
      pullRequests,
      teams,
      linkedPages,
      pageContributors,
      sources,
    };
  }

  if (allowDemoFallback) {
    return {
      ...DEMO_TEAMWORK_GRAPH,
      statusMessage: `Live Teamwork Graph unavailable (${errors[0] ?? 'not provisioned on site'}); showing Demo Workspace graph model.`,
    };
  }

  return {
    available: false,
    mode: 'unavailable',
    statusMessage: `Teamwork Graph unavailable on this site: ${errors.join('; ') || 'No curated query permissions granted.'}`,
    curatedQueriesUsed: [],
    assignedWorkItems: [],
    recentlyViewed: [],
    pullRequests: [],
    teams: [],
    linkedPages: [],
    pageContributors: [],
    sources: [],
  };
}
