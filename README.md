# SHIPMIND AI

**Your team's collective intelligence. One decision ahead.**

SHIPMIND AI is an **Atlassian Forge** engineering context intelligence, Decision Memory, and delivery risk platform built for **Atlassian Codegeist 2026**. It connects fragmented knowledge across **Jira issues**, **Confluence pages**, **technical decisions**, **dependency graphs**, **Rovo Agents**, **Atlassian MCP**, and **Teamwork Graph** into evidence-backed engineering intelligence.

---

## Live Links & Demo Media

| Resource | Link |
|---|---|
| **Atlassian Cloud App (Jira Production)** | https://one-atlas-mbrp.atlassian.net/jira/apps/ef313fad-fcbf-45ab-9fe7-8e0fe6733c7e/aec9648a-a61e-4833-85c6-219771a02199 |
| **Atlassian Forge Developer Console & Distribution** | https://developer.atlassian.com/console/myapps/ef313fad-fcbf-45ab-9fe7-8e0fe6733c7e/manage/distribution |
| **Interactive Web Preview (Vercel — 9-Screen Console)** | https://shipmind-ai-beta.vercel.app |
| **Vercel Preview — Jira Issue Panel (`SHIP-101`)** | https://shipmind-ai-beta.vercel.app/?module=jira:issuePanel&issueKey=SHIP-101 |
| **Vercel Preview — Confluence Byline (`ADR-002`)** | https://shipmind-ai-beta.vercel.app/?module=confluence:contentBylineItem&pageId=88001 |
| **Demo Video (1080p MP4, AI Voiceover + Captions, 4m 25s)** | [shipmind-ai-demo-1080p.mp4](https://github.com/priyanrajj-hub/atlasian-hackathon/blob/main/docs/demo/shipmind-ai-demo-1080p.mp4) |
| **Demo Video Subtitles (Word-Synced `.srt`)** | [shipmind-ai-captions.srt](https://github.com/priyanrajj-hub/atlasian-hackathon/blob/main/docs/demo/shipmind-ai-captions.srt) |
| **GitHub Repository** | https://github.com/priyanrajj-hub/atlasian-hackathon |

*(Note: The Vercel deployment serves the standalone React Custom UI in clearly labeled **Demo Workspace** mode so anyone can explore all 9 screens, Conflict Checker, Dependency Graph, and Rovo/MCP simulator without an Atlassian login. The full serverless Atlassian Forge backend runs natively on Atlassian Cloud via `manifest.yml`.)*

---

## Screenshots

| Executive Delivery Overview | Issue Context Investigation (`SHIP-101`) |
|---|---|
| ![Overview Dashboard](docs/demo/gallery/01_overview_dashboard_3x2.png) | ![Issue Investigation](docs/demo/gallery/02_issue_investigation_3x2.png) |

| Decision Memory & Conflict Checker | Rovo Engineering Agent & Atlassian MCP |
|---|---|
| ![Decision Explorer](docs/demo/gallery/03_decision_conflict_3x2.png) | ![Rovo Agent & MCP](docs/demo/gallery/04_rovo_mcp_console_3x2.png) |

---

## Key Capabilities

1. **Context Intelligence (`jira:globalPage` & `jira:issuePanel`)**
   - Investigates any Jira issue and explains *why the task matters* using real linked issues, Confluence docs, technical decisions, and Teamwork Graph relationships.
   - Every finding cites its concrete source (`jira_issue`, `confluence_page`, `decision_record`, `teamwork_graph`).
2. **Engineering Risk Intelligence**
   - Detects unresolved blockers, circular or missing dependencies, conflicting technical decisions, stale Confluence documentation, ownership gaps, and aging high-priority issues.
3. **Explainable Delivery Confidence Engine**
   - Computes a transparent `0–100` operational health index (`Healthy`, `Watch`, `At Risk`, `Critical`) with explicit category deductions and weights—never presented as a statistically validated forecast.
4. **Decision Memory & Conflict Detection (`confluence:contentBylineItem` & `jira:issuePanel`)**
   - Stores structured architectural decisions (`@forge/kvs`) linked to Jira issues and Confluence pages.
   - Detects opposing architectural choices (e.g., stateless JWT vs. stateful Redis session lookup) and flags proposed changes that contradict accepted decisions.
5. **Rovo Engineering Agent (`rovo:agent` + `action`)**
   - Native Rovo Agent backed by 7 validated Forge `action` modules (5 read-only intelligence actions + 2 permission-guarded write actions).
6. **Atlassian MCP Server (`rovo:mcp`)**
   - Exposes 5 structured intelligence tools (`investigate-issue-context`, `analyze-project-risk`, `find-related-decisions`, `explain-dependencies`, `generate-delivery-report`) for Rovo Studio and MCP-compatible clients.
7. **Teamwork Graph Integration (`requestTeamworkGraph`)**
   - Queries Teamwork Graph via `api.asUser().requestTeamworkGraph(...)` using documented GraphQL curated queries (`atlassianUserAssignedJiraWorkItems`, `atlassianUserRecentlyViewed`, `atlassianUserPullRequests`, `atlassianUserInTeams`, `confluencePageLinkedConfluencePages`, `confluencePageContributors`) with explicit capability reporting and graceful Demo Workspace fallback when a site has not enabled Teamwork Graph.

---

## Architecture Overview

```mermaid
flowchart LR
  User["Engineer / PM in Jira & Confluence"] --> UI["React + TypeScript Custom UI (@forge/bridge)"]
  Rovo["Rovo Agent & MCP Clients"] --> Actions["Forge Action Handlers (rovo:agent + rovo:mcp)"]
  UI --> Resolver["Forge Resolver (src/index.ts)"]
  Resolver --> Orch["Intelligence Orchestrator"]
  Actions --> Orch
  Orch --> Jira["Jira Cloud REST v3 (asUser)"]
  Orch --> Conf["Confluence Cloud REST (asUser)"]
  Orch --> TWG["Teamwork Graph Curated GraphQL (asUser)"]
  Orch --> KVS["Forge Storage (@forge/kvs)"]
  Orch --> Engines["Decision, Dependency, Risk & Confidence Engines"]
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for full details.

---

## Quick Start (Local Development & Verification)

### Prerequisites
- **Node.js** 22+ or 24 (`nodejs24.x` Forge runtime)
- **Atlassian Forge CLI** (`npm install -g @forge/cli`) for deploying to an Atlassian Cloud developer site

### Install, Build, Test, and Validate

```bash
# 1. Install backend & test dependencies
npm install

# 2. Install Custom UI dependencies
npm --prefix static/shipmind-ui install

# 3. Validate Forge manifest against @forge/manifest
npm run validate:manifest

# 4. Run unit & integration tests (Vitest: 16/16 passing)
npm test

# 5. Run TypeScript checks, ESLint, and production builds
npm run typecheck
npm run lint
npm run build
```

### Local UI Preview (No Atlassian Site Required)
```bash
npm run dev:ui
```

Open the printed localhost URL. Append `?module=jira:issuePanel&issueKey=SHIP-101` or `?module=confluence:contentBylineItem&pageId=88001` to preview the embedded Jira Issue Panel and Confluence Byline views.

---

## Deploying to Your Atlassian Developer Site

See [docs/INSTALLATION_AND_DEPLOYMENT.md](docs/INSTALLATION_AND_DEPLOYMENT.md) for the complete step-by-step guide (`forge login`, `forge register`, `forge deploy`, `forge install`).

---

## Judge Testing Guide (Reproducible Demo Scenario)

Whether testing on a fresh Atlassian developer site (with Demo Workspace fallback enabled in **Settings & Integrations**) or with live Jira/Confluence projects:

1. Open **Apps → SHIPMIND AI** in Jira (`jira:globalPage`), or select **`SHIP — ShipMind Core Platform (Demo Workspace)`** in the **Workspace Project** dropdown.
2. Review the **Overview Dashboard** (`Delivery Confidence`, `Open Blockers`, `Decision Conflicts`, `Stale Confluence Docs`).
3. Click **Investigate `SHIP-101`** (or enter any live Jira issue key on your site) to view *Why This Task Matters*, Confluence links, Decision Memory, and Dependency Topology.
4. Open **Decision Explorer** and enter `Store stateful Redis session on every request` into **Conflict Check Against Proposed Implementation** to see `DEC-002` conflict detection fire with source evidence.
5. Open **Rovo Agent & MCP** to run any of the 5 starter prompts and inspect the invoked MCP tool and source citations.
6. Open a Jira issue directly to verify the **SHIPMIND Context & Decisions** issue panel (`jira:issuePanel`) and log a new decision.
7. Open **Settings & Integrations** to inspect least-privilege write controls (`allowRovoWriteActions`), project allowlists, and the live **Security & Write Action Audit Log**.

---

## Documentation & Demo Video

- **Interactive Web Preview (Vercel):** https://shipmind-ai-beta.vercel.app
- **Demo Video (1080p MP4 with AI Voiceover & Captions, 4m 25s):** [shipmind-ai-demo-1080p.mp4](docs/demo/shipmind-ai-demo-1080p.mp4)
- **Subtitles / Captions (SRT):** [shipmind-ai-captions.srt](docs/demo/shipmind-ai-captions.srt)
- **Devpost Submission Copy:** [DEVPOST_SUBMISSION.md](docs/DEVPOST_SUBMISSION.md)
- [Architecture Guide](docs/ARCHITECTURE.md)
- [Installation & Deployment Guide](docs/INSTALLATION_AND_DEPLOYMENT.md)
- [Security & Least-Privilege Model](docs/SECURITY.md)
- [Demo Video Walkthrough Script](docs/DEMO_WALKTHROUGH.md)
