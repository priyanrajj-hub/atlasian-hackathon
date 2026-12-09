# SHIPMIND AI — Demo Video Script (Under 5 Minutes)

## 0:00 – 0:30 | The Problem
- Show a Jira issue with missing context, an outdated Confluence runbook, and an ongoing architecture debate.
- Explain: teams don't fail from lack of tickets—they fail because decisions, docs, dependencies, and ownership live in silos.

## 0:30 – 1:15 | Executive Overview & Delivery Confidence
- Open **SHIPMIND AI (`jira:globalPage`) → Overview Dashboard**.
- Highlight the **Delivery Confidence Index** (`0–100`), its transparent deduction formula (blockers, decision conflicts, dependencies, stale docs, ownership gaps), and the explicit non-probabilistic disclaimer.

## 1:15 – 2:15 | Issue Context & Decision Conflict Detection
- Click **Investigate `SHIP-101`** (and show the embedded `jira:issuePanel` directly on a Jira issue).
- Show *Why This Task Matters*, linked Confluence ADR-002 vs. stale 142-day-old Runbook, and the active conflict between `DEC-002` (Stateless Edge JWT) and `DEC-004` (Stateful Redis session lookup).
- Open **Decision Explorer** and run a live conflict check against a proposed change.

## 2:15 – 3:15 | Dependency Topology & Risk Mitigation
- Open **Dependency Explorer** to trace how `SHIP-104 → SHIP-101 → SHIP-102 → SHIP-106` blocks the enterprise pilot milestone.
- Open **Risk Analysis**, show evidence + source pills, and demonstrate creating a guarded mitigation task with audit logging in **Settings & Integrations**.

## 3:15 – 4:15 | Rovo Agent, Atlassian MCP & Teamwork Graph
- Open **Rovo Agent & MCP** (and/or Rovo Chat on the site) and ask: *"Why is SHIP-101 blocked and which decisions conflict?"*
- Show the invoked MCP tool (`find_related_decisions` / `investigate_issue_context`), structured citations, and **Project Intelligence → Teamwork Graph** curated queries.

## 4:15 – 4:45 | Impact & Wrap-Up
- Summarize: Built natively on Atlassian Forge (`jira:globalPage`, `jira:issuePanel`, `confluence:contentBylineItem`, `rovo:agent`, `rovo:mcp`, `@forge/kvs`, `requestTeamworkGraph`) with least-privilege `asUser()` security and full automated tests.
