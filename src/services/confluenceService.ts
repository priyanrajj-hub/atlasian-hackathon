import api, { route } from '@forge/api';
import type { ConfluenceDocSummary } from '../types/domain';
import { sanitizeUntrustedText } from '../utils/security';

const ISSUE_REF_REGEX = /\b[A-Z][A-Z0-9_]{1,14}-\d{1,7}\b/g;

function stripHtmlTags(html: string): string {
  return sanitizeUntrustedText(
    html
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' '),
    600
  );
}

function computeAgeDays(isoDate: string): number {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24)));
}

interface RawConfluenceLabel {
  name?: string;
}

interface RawConfluenceContent {
  id: string | number;
  title?: string;
  excerpt?: string;
  createdAt?: string;
  body?: {
    storage?: { value?: string };
    view?: { value?: string };
  };
  version?: {
    when?: string;
    by?: { displayName?: string };
  };
  history?: {
    lastUpdated?: { when?: string };
    createdBy?: { displayName?: string };
  };
  space?: {
    key?: string;
    name?: string;
  };
  _expandable?: {
    space?: string;
  };
  _links?: {
    webui?: string;
    base?: string;
  };
  metadata?: {
    labels?: {
      results?: RawConfluenceLabel[];
    };
  };
}

function mapConfluenceContent(
  raw: RawConfluenceContent,
  staleThresholdDays: number,
  origin: string
): ConfluenceDocSummary {
  const id = String(raw.id);
  const title = sanitizeUntrustedText(raw.title ?? `Page ${id}`, 200);
  const bodyHtml = String(raw.body?.storage?.value ?? raw.body?.view?.value ?? raw.excerpt ?? '');
  const excerpt = stripHtmlTags(bodyHtml) || title;
  const lastUpdatedAt = String(
    raw.version?.when ?? raw.history?.lastUpdated?.when ?? raw.createdAt ?? new Date().toISOString()
  );
  const ageDays = computeAgeDays(lastUpdatedAt);

  const issueMatches = new Set<string>();
  for (const m of `${title} ${excerpt}`.match(ISSUE_REF_REGEX) ?? []) {
    issueMatches.add(m);
  }

  const spaceKey = String(raw.space?.key ?? raw._expandable?.space?.split('/').pop() ?? 'CONF');
  const webUi = String(raw._links?.webui ?? `/spaces/${spaceKey}/pages/${id}`);

  return {
    id,
    title,
    spaceKey,
    spaceName: raw.space?.name ? sanitizeUntrustedText(raw.space.name, 100) : undefined,
    excerpt,
    author: sanitizeUntrustedText(
      raw.version?.by?.displayName ?? raw.history?.createdBy?.displayName ?? 'Atlassian User',
      100
    ),
    lastUpdatedAt,
    ageDays,
    isStale: ageDays >= staleThresholdDays,
    linkedIssueKeys: Array.from(issueMatches),
    tags: Array.isArray(raw.metadata?.labels?.results)
      ? raw.metadata.labels.results
          .map((l) => sanitizeUntrustedText(l?.name ?? '', 40))
          .filter(Boolean)
      : [],
    url: `${origin}/wiki${webUi.startsWith('/') ? webUi : `/${webUi}`}`,
  };
}

export async function searchConfluencePages(
  queryText: string,
  staleThresholdDays = 90,
  limit = 15
): Promise<ConfluenceDocSummary[]> {
  const safeTerm = sanitizeUntrustedText(queryText, 80).replace(/["\\]/g, ' ').trim();
  const cql = safeTerm
    ? `type = page AND (title ~ "${safeTerm}" OR text ~ "${safeTerm}") ORDER BY lastmodified DESC`
    : 'type = page ORDER BY lastmodified DESC';

  const response = await api
    .asUser()
    .requestConfluence(
      route`/wiki/rest/api/content/search?cql=${cql}&limit=${limit}&expand=space,version,body.storage,metadata.labels`,
      { headers: { Accept: 'application/json' } }
    );

  if (!response.ok) {
    throw new Error(`Confluence search failed (${response.status})`);
  }

  const data = (await response.json()) as {
    results?: RawConfluenceContent[];
    _links?: { base?: string };
  };

  let origin = 'https://atlassian.net';
  if (data._links?.base) {
    try {
      origin = new URL(data._links.base).origin;
    } catch {
      origin = 'https://atlassian.net';
    }
  }

  return (data.results ?? []).map((raw) => mapConfluenceContent(raw, staleThresholdDays, origin));
}

export async function fetchConfluencePageById(
  pageId: string,
  staleThresholdDays = 90
): Promise<ConfluenceDocSummary> {
  const response = await api
    .asUser()
    .requestConfluence(
      route`/wiki/rest/api/content/${pageId}?expand=space,version,body.storage,metadata.labels`,
      { headers: { Accept: 'application/json' } }
    );

  if (!response.ok) {
    throw new Error(`Confluence page ${pageId} fetch failed (${response.status})`);
  }

  const raw = (await response.json()) as RawConfluenceContent;
  let origin = 'https://atlassian.net';
  if (raw._links?.base) {
    try {
      origin = new URL(raw._links.base).origin;
    } catch {
      origin = 'https://atlassian.net';
    }
  }
  return mapConfluenceContent(raw, staleThresholdDays, origin);
}
