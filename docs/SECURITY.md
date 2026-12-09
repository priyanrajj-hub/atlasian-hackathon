# Security & Governance Architecture

## 1. Least-Privilege Scopes (`manifest.yml`)

SHIPMIND AI requests only the scopes needed for its declared modules:
- `storage:app`: App-isolated `@forge/kvs` storage for Decision Memory, settings, and audit logs.
- `read:jira-work`, `read:jira-user`: Read Jira projects, issues, links, and assignees as the current user.
- `write:jira-work`: Used exclusively by the permission-guarded `create-mitigation-task` action.
- `read:confluence-content.summary`, `read:confluence-content.all`, `read:confluence-space.summary`, `search:confluence`, `read:page:confluence`, `read:space:confluence`: Read Confluence pages and metadata for staleness and decision context.
- `read:graph:*`: Read-only Teamwork Graph curated query scopes (`issue:jira`, `issue-remote-link:jira`, `project:jira`, `project:atlassian`, `page:confluence`, `goal:atlassian`, `team:atlassian`, `user:atlassian`, `pull-request:external`).

## 2. User Permission Enforcement (`asUser`)

All Jira, Confluence, and Teamwork Graph calls execute through `api.asUser()`, ensuring Forge enforces Atlassian's native project, page, and graph visibility boundaries per user. SHIPMIND never elevates privileges with `asApp()` to bypass Jira or Confluence permissions.

## 3. Write Action Guardrails

Automated write actions triggered via Rovo (`log-engineering-decision` and `create-mitigation-task`) are **disabled by default** (`allowRovoWriteActions: false`). To permit writes:
1. An authenticated user context (`accountId`) must be present.
2. `allowRovoWriteActions` must be explicitly enabled in **Settings & Integrations**.
3. If `authorizedWriteProjects` is configured, the target Jira project key must match the allowlist.
4. Every allowed or denied write attempt is persisted in the **Security & Write Action Audit Log** (`audit:*` in `@forge/kvs`).

## 4. Input Validation & Prompt Injection Defense (`src/utils/security.ts`)

- Strict regex validation for Jira issue keys (`^[A-Z][A-Z0-9_]{1,14}-\d{1,7}$`), project keys (`^[A-Z][A-Z0-9_]{1,14}$`), and Confluence page IDs.
- Control characters and common prompt-injection directives (`ignore previous instructions`, `<|system|>`, `system:`, etc.) are stripped/neutralized by `sanitizeUntrustedText` before text enters summaries or Rovo payloads.
- Errors returned to UI or Rovo callers pass through `toSafeErrorMessage` to prevent stack-trace or credential leakage.
