# Installation, Configuration & Deployment Guide

## 1. Atlassian Cloud Developer Site Setup

1. Create or sign in to a free Atlassian Cloud developer site (with **Jira**, **Confluence**, and **Rovo** enabled) from the Atlassian Developer Console.
2. Create an Atlassian API token for the Forge CLI at https://id.atlassian.com/manage-profile/security/api-tokens.
3. Install the Forge CLI globally:
   ```bash
   npm install -g @forge/cli
   ```
4. Authenticate the CLI:
   ```bash
   forge login
   ```

## 2. Register & Build SHIPMIND AI

Because `manifest.yml` ships with a placeholder UUID (`00000000-0000-0000-0000-000000000000`) in source control, register the app under your own Atlassian Developer account before deploying:

```bash
# Build backend TypeScript and React Custom UI bundle
npm install
npm --prefix static/shipmind-ui install
npm run build

# Register a unique Forge App ID in manifest.yml
forge register
```

## 3. Validate, Deploy & Install

```bash
# Validate manifest & lint
npm run validate:manifest
forge lint

# Deploy to development environment
forge deploy

# Install on your Jira + Confluence developer site
forge install
```

When prompted by `forge install`, select **Jira** first and then run `forge install --product confluence` so both Jira and Confluence modules are active on your site.

Whenever scopes in `manifest.yml` change, re-run:
```bash
forge deploy
forge install --upgrade
```

## 4. Enabling Rovo Agent & MCP

- Once installed, open **Rovo Chat / Studio** on your Atlassian site and select **SHIPMIND Engineering Agent** (`shipmind-engineering-agent`).
- For **Atlassian MCP (`rovo:mcp`)**, site admins can opt in to expose `SHIPMIND AI MCP Server` tools (`investigate-issue-context`, `analyze-project-risk`, `find-related-decisions`, `explain-dependencies`, `generate-delivery-report`) to Rovo Studio or compatible MCP clients.
- Note on **Teamwork Graph**: Teamwork Graph curated queries require a site where Teamwork Graph is provisioned and the user grants the `read:graph:*` consent scopes. If unavailable on a test site, SHIPMIND explicitly reports the status in **Project Intelligence** and falls back to the clearly labeled Demo Workspace when enabled.

## 5. Production Distribution for Judges

To generate an installation link for Codegeist 2026 judges:
```bash
forge deploy -e production
```
Then open the **Atlassian Developer Console → Your App → Distribution** to enable sharing and copy the **Installation Link**.
