export class ValidationError extends Error {
  readonly code = 'VALIDATION_ERROR';
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class PermissionError extends Error {
  readonly code = 'PERMISSION_DENIED';
  constructor(message: string) {
    super(message);
    this.name = 'PermissionError';
  }
}

const ISSUE_KEY_REGEX = /^[A-Z][A-Z0-9_]{1,14}-\d{1,7}$/;
const PROJECT_KEY_REGEX = /^[A-Z][A-Z0-9_]{1,14}$/;
const PAGE_ID_REGEX = /^\d{1,20}$/;

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/gi,
  /system\s*:\s*/gi,
  /<\|?(system|assistant|developer|im_start|im_end)\|?>/gi,
  /you\s+are\s+now\s+/gi,
  /disregard\s+(the\s+)?rules/gi,
  /execute\s+arbitrary\s+/gi,
];

/**
 * Strips control characters and neutralizes prompt-injection patterns
 * before external Atlassian content or user input is placed into summaries or Rovo prompts.
 */
export function sanitizeUntrustedText(input: unknown, maxLength = 2000): string {
  if (typeof input !== 'string') {
    return '';
  }

  let cleaned = input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .trim();

  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, '[filtered-directive]');
  }

  if (cleaned.length > maxLength) {
    cleaned = `${cleaned.slice(0, maxLength - 3)}...`;
  }

  return cleaned;
}

export function validateIssueKey(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new ValidationError('Issue key must be a non-empty string.');
  }
  const normalized = raw.trim().toUpperCase();
  if (!ISSUE_KEY_REGEX.test(normalized)) {
    throw new ValidationError(
      `Invalid Jira issue key "${sanitizeUntrustedText(raw, 40)}". Expected format like ENG-101.`
    );
  }
  return normalized;
}

export function validateProjectKey(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new ValidationError('Project key must be a non-empty string.');
  }
  const normalized = raw.trim().toUpperCase();
  if (!PROJECT_KEY_REGEX.test(normalized)) {
    throw new ValidationError(
      `Invalid Jira project key "${sanitizeUntrustedText(raw, 40)}". Expected 2-15 uppercase alphanumeric characters.`
    );
  }
  return normalized;
}

export function validateOptionalIssueKey(raw: unknown): string | undefined {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return undefined;
  }
  return validateIssueKey(raw);
}

export function validatePageId(raw: unknown): string {
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    throw new ValidationError('Confluence page ID must be provided.');
  }
  const normalized = String(raw).trim();
  if (!PAGE_ID_REGEX.test(normalized)) {
    throw new ValidationError('Invalid Confluence page ID format.');
  }
  return normalized;
}

export function validateSearchQuery(raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim().length < 2) {
    throw new ValidationError('Search query must be at least 2 characters long.');
  }
  return sanitizeUntrustedText(raw, 300);
}

export interface CreateDecisionInput {
  title: string;
  rationale: string;
  impactArea: string;
  status?: 'accepted' | 'proposed' | 'superseded';
  linkedIssueKeys?: string[];
  linkedPageIds?: string[];
  tags?: string[];
  owner?: string;
}

export function validateCreateDecisionInput(raw: Record<string, unknown>): CreateDecisionInput {
  const title = sanitizeUntrustedText(raw.title, 160);
  const rationale = sanitizeUntrustedText(raw.rationale, 2000);
  const impactArea = sanitizeUntrustedText(raw.impactArea ?? 'Architecture', 80) || 'Architecture';

  if (title.length < 4) {
    throw new ValidationError('Decision title must be at least 4 characters.');
  }
  if (rationale.length < 10) {
    throw new ValidationError('Decision rationale must be at least 10 characters.');
  }

  const allowedStatuses = new Set(['accepted', 'proposed', 'superseded']);
  const statusRaw = typeof raw.status === 'string' ? raw.status.trim().toLowerCase() : 'accepted';
  const status = (allowedStatuses.has(statusRaw) ? statusRaw : 'accepted') as
    | 'accepted'
    | 'proposed'
    | 'superseded';

  const linkedIssueKeys: string[] = [];
  if (Array.isArray(raw.linkedIssueKeys)) {
    for (const item of raw.linkedIssueKeys.slice(0, 20)) {
      if (typeof item === 'string' && item.trim()) {
        linkedIssueKeys.push(validateIssueKey(item));
      }
    }
  } else if (typeof raw.issueKey === 'string' && raw.issueKey.trim()) {
    linkedIssueKeys.push(validateIssueKey(raw.issueKey));
  }

  const linkedPageIds: string[] = [];
  if (Array.isArray(raw.linkedPageIds)) {
    for (const item of raw.linkedPageIds.slice(0, 20)) {
      if (item !== undefined && item !== null && String(item).trim()) {
        linkedPageIds.push(validatePageId(item));
      }
    }
  }

  const tags = Array.isArray(raw.tags)
    ? raw.tags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => sanitizeUntrustedText(t, 40).toLowerCase())
        .slice(0, 12)
    : [];

  const owner = raw.owner ? sanitizeUntrustedText(raw.owner, 100) : undefined;

  return {
    title,
    rationale,
    impactArea,
    status,
    linkedIssueKeys,
    linkedPageIds,
    tags,
    owner,
  };
}

export interface CreateMitigationInput {
  projectKey: string;
  summary: string;
  rationale: string;
}

export function validateCreateMitigationInput(raw: Record<string, unknown>): CreateMitigationInput {
  const projectKey = validateProjectKey(raw.projectKey);
  const summary = sanitizeUntrustedText(raw.summary, 200);
  const rationale = sanitizeUntrustedText(raw.rationale, 2000);

  if (summary.length < 5) {
    throw new ValidationError('Mitigation task summary must be at least 5 characters.');
  }
  if (rationale.length < 10) {
    throw new ValidationError('Mitigation rationale must be at least 10 characters.');
  }

  return { projectKey, summary, rationale };
}

export function assertWriteAuthorized(params: {
  allowRovoWriteActions: boolean;
  authorizedProjects?: string[];
  targetProjectKey?: string;
  hasUserContext: boolean;
}): void {
  if (!params.hasUserContext) {
    throw new PermissionError(
      'Write operation requires an authenticated user context (asUser) and cannot run anonymously.'
    );
  }
  if (!params.allowRovoWriteActions) {
    throw new PermissionError(
      'Automated write actions are disabled in SHIPMIND Settings. Enable "Allow authorized Rovo write actions" to permit this operation.'
    );
  }
  if (
    params.targetProjectKey &&
    params.authorizedProjects &&
    params.authorizedProjects.length > 0 &&
    !params.authorizedProjects.includes(params.targetProjectKey)
  ) {
    throw new PermissionError(
      `Project "${params.targetProjectKey}" is not in the authorized write project allowlist (${params.authorizedProjects.join(', ')}).`
    );
  }
}

/**
 * Escapes Jira wiki/ADF plain text safely; returns structured error strings without leaking stack traces.
 */
export function toSafeErrorMessage(error: unknown): string {
  if (error instanceof ValidationError || error instanceof PermissionError) {
    return error.message;
  }
  if (error instanceof Error) {
    return sanitizeUntrustedText(error.message, 300) || 'Unexpected backend error';
  }
  return 'Unexpected backend error';
}
