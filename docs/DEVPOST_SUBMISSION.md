# SHIPMIND AI — Codegeist 2026 Devpost Submission

## Project Title & Tagline
- **Name:** SHIPMIND AI
- **Tagline:** Your team's collective intelligence. One decision ahead.
- **Forge App ID:** `ari:cloud:ecosystem::app/ef313fad-fcbf-45ab-9fe7-8e0fe6733c7e`
- **Atlassian Cloud Production Jira App:** https://one-atlas-mbrp.atlassian.net/jira/apps/ef313fad-fcbf-45ab-9fe7-8e0fe6733c7e/aec9648a-a61e-4833-85c6-219771a02199
- **Interactive Web Preview (Vercel):** https://shipmind-ai-beta.vercel.app
- **Repository:** https://github.com/priyanrajj-hub/atlasian-hackathon
- **Demo Video (1080p MP4):** [docs/demo/shipmind-ai-demo-1080p.mp4](demo/shipmind-ai-demo-1080p.mp4)
- **Captions (SRT):** [docs/demo/shipmind-ai-captions.srt](demo/shipmind-ai-captions.srt)
- **3:2 Gallery Images (`1500×1000`):**
  1. [01_overview_dashboard_3x2.png](demo/gallery/01_overview_dashboard_3x2.png)
  2. [02_issue_investigation_3x2.png](demo/gallery/02_issue_investigation_3x2.png)
  3. [03_decision_conflict_3x2.png](demo/gallery/03_decision_conflict_3x2.png)
  4. [04_rovo_mcp_console_3x2.png](demo/gallery/04_rovo_mcp_console_3x2.png)
  5. [05_project_teamwork_graph_3x2.png](demo/gallery/05_project_teamwork_graph_3x2.png)

## Built With (Tags)
`atlassian-forge`, `rovo`, `mcp`, `jira`, `confluence`, `teamwork-graph`, `typescript`, `react`, `node.js`, `github`

---

## About the Project

### Inspiration
Software teams rarely miss deadlines because of a lack of tickets—they miss them because critical engineering context is fragmented. Architectural decisions sit buried in Confluence pages, blockers hide across Jira issue links, and new implementations silently contradict earlier accepted decisions.

We asked: *what if a team could see why a task matters, catch architectural conflicts before shipping, and ask an evidence-backed Rovo agent for grounded answers—right inside Jira and Confluence?* That became **SHIPMIND AI**: *Your team's collective intelligence. One decision ahead.*

### What it does
SHIPMIND AI is an Atlassian Forge context intelligence, Decision Memory, and engineering risk platform spanning Jira, Confluence, Rovo, Atlassian MCP, and Teamwork Graph:

- **Context Intelligence (`jira:globalPage` & `jira:issuePanel`)**: Investigates any Jira issue to explain *why the task matters* using linked issues, relevant Confluence docs, Decision Memory records, dependency blast radius, and Teamwork Graph relationships—with clickable source citations on every finding.
- **Engineering Risk Intelligence**: Scans projects for unresolved blockers, circular or missing dependencies, conflicting technical decisions, stale Confluence documentation, ownership gaps, and aging high-priority work, with permission-guarded Jira mitigation task creation.
- **Explainable Delivery Confidence Engine**: Computes a deterministic `0–100` operational health index (`Healthy`, `Watch`, `At Risk`, `Critical`) with weighted category deductions and a transparent formula (explicitly framed as an operational health index, not a statistical probability).
- **Decision Memory & Conflict Detection (`@forge/kvs` + `confluence:contentBylineItem`)**: Captures structured architectural decisions (`accepted`, `proposed`, `superseded`) linked to Jira issues and Confluence pages, and automatically flags opposing architectural choices or proposed changes that contradict active decisions.
- **Rovo Engineering Agent (`rovo:agent` + `action`) & Atlassian MCP (`rovo:mcp`)**: Powers a native Rovo agent with 7 Forge actions (5 read-only intelligence actions and 2 permission-guarded write actions) and exposes 5 tools over `rovo:mcp` (`investigate-issue-context`, `analyze-project-risk`, `find-related-decisions`, `explain-dependencies`, `generate-delivery-report`).
- **Teamwork Graph Integration**: Queries documented GraphQL curated queries (`atlassianUserAssignedJiraWorkItems`, `atlassianUserRecentlyViewed`, `atlassianUserInTeams`, `atlassianUserPullRequests`, `confluencePageLinkedConfluencePages`, `confluencePageContributors`) via `api.asUser().requestTeamworkGraph(...)` with explicit live vs. fallback status reporting.
- **Exportable Executive Reports & Security Audit Trail**: Generates Markdown/JSON delivery briefings and enforces `asUser()` permissions, project write allowlists, prompt-injection sanitization, and an audit log in Forge KVS.

### How we built it
- **Atlassian Forge (`nodejs24.x`)**: Serverless Forge backend (`@forge/resolver`, `@forge/api`, `@forge/kvs`) and React 19 + TypeScript Custom UI (`@forge/bridge`) with zero external backend servers.
- **Manifest Modules**: `jira:globalPage` (9-screen Enterprise Console), `jira:issuePanel`, `confluence:contentBylineItem`, `rovo:agent`, `rovo:mcp`, and 7 `action` modules.
- **AI Reasoning via Rovo**: Native Rovo reasoning and MCP tool execution without billed external LLM APIs.
- **Testing & Verification**: Automated Vitest suites covering backend engines, security/validation, Rovo/MCP handlers, and React Testing Library UI integration across all 9 screens and embedded panels.
