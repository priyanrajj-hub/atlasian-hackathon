# SHIPMIND AI — Architecture Documentation

## 1. Forge Modules (`manifest.yml`)

| Module | Key | Purpose |
|---|---|---|
| `jira:globalPage` | `shipmind-global-page` | 9-screen Enterprise Engineering Intelligence Console under Jira **Apps** |
| `jira:issuePanel` | `shipmind-issue-panel` | Embedded context summary, decision timeline, risk alerts, and decision logger inside Jira issues |
| `confluence:contentBylineItem` | `shipmind-confluence-byline` | Page freshness badge, linked technical decisions, conflicts, and Teamwork Graph contributors |
| `rovo:agent` | `shipmind-engineering-agent` | Native Rovo Engineering Intelligence Agent with conversation starters and 7 Forge actions |
| `rovo:mcp` | `shipmind-mcp-server` | Exposes 5 structured engineering intelligence tools over Atlassian MCP |
| `action` | 7 action definitions | Shared backend actions consumed by both `rovo:agent` and `rovo:mcp` |

## 2. Backend Layer (`src/`)

- **`src/index.ts`**: Exports `@forge/resolver` definitions for Custom UI (`handler`) and all 7 Rovo/MCP action entrypoints (`investigateIssueAction`, `analyzeProjectRiskAction`, `findRelatedDecisionsAction`, `explainDependenciesAction`, `generateDeliveryReportAction`, `logDecisionAction`, `createMitigationTaskAction`).
- **`src/services/intelligenceOrchestrator.ts`**: Coordinates data retrieval across Jira, Confluence, Decision Memory (`@forge/kvs`), and Teamwork Graph, then executes the pure intelligence engines.
- **`src/services/jiraService.ts`**: Uses `api.asUser().requestJira(...)` against Jira Cloud REST API v3 (`/rest/api/3/project/search`, `/rest/api/3/search/jql`, `/rest/api/3/issue/{key}`, and `/rest/api/3/issue`). Parses Atlassian Document Format (ADF) safely to plain text.
- **`src/services/confluenceService.ts`**: Uses `api.asUser().requestConfluence(...)` to search and inspect Confluence pages, compute document age against the configurable staleness threshold, and extract linked Jira issue keys.
- **`src/services/teamworkGraphService.ts`**: Queries Teamwork Graph via `api.asUser().requestTeamworkGraph(...)` using documented GraphQL curated queries:
  - `atlassianUserAssignedJiraWorkItems`
  - `atlassianUserRecentlyViewed`
  - `atlassianUserInTeams`
  - `atlassianUserPullRequests`
  - `confluencePageLinkedConfluencePages`
  - `confluencePageContributors`
- **`src/services/decisionEngine.ts`**: Scores decision relevance against Jira issues/Confluence docs and detects opposing architectural patterns and proposed-change contradictions.
- **`src/services/dependencyEngine.ts`**: Builds a directed dependency graph, computes upstream blockers and downstream blast radius via BFS, detects cycles via DFS, and flags prose dependency hints missing formal Jira links.
- **`src/services/riskEngine.ts`**: Produces structured `EngineeringRisk` findings with category, severity, evidence, `EvidenceSource[]`, and recommended action.
- **`src/services/confidenceEngine.ts`**: Computes the deterministic `0–100` Delivery Confidence index with capped category deductions.

## 3. Custom UI Layer (`static/shipmind-ui/`)

- Built with **React 19 + TypeScript + Vite** using Atlassian Design System surface/color/typography tokens (`src/styles/atlassian.css`).
- Uses `@forge/bridge` (`invoke`, `view`, `router`) inside Forge iframes, and falls back to `localPreviewRuntime.ts` when run standalone in a local browser (`npm run dev:ui`), clearly labeled as `Demo Workspace` + `Local Browser Preview`.

## 4. Storage Layout (`@forge/kvs`)

- `decision:<ID>`: Structured `DecisionRecord` objects (`DEC-001`, etc.) isolated per app installation.
- `settings:app`: `AppSettings` (`defaultProjectKey`, `staleDocThresholdDays`, `enableDemoFallback`, `allowRovoWriteActions`, `authorizedWriteProjects`).
- `audit:<timestamp>:<ID>`: Security and write-action audit trail.
- `meta:demo-seeded`: One-time initialization marker so Demo Workspace decisions are seeded cleanly without overwriting user-created records.
