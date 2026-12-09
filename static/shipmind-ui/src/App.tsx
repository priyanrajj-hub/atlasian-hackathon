import React, { useEffect, useState } from 'react';
import {
  Bot,
  FileBarChart2,
  FolderKanban,
  GitCommit,
  LayoutDashboard,
  Network,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { callResolver, detectBootContext } from './api/bridgeClient';
import type { BootContext, ProjectIntelligenceReport, ScreenId } from './types';
import { ConfluenceBylineView } from './views/ConfluenceBylineView';
import { JiraIssuePanelView } from './views/JiraIssuePanelView';
import {
  DecisionExplorerScreen,
  IssueInvestigationScreen,
  OverviewDashboardScreen,
  ProjectIntelligenceScreen,
  RiskAnalysisScreen,
} from './views/CoreScreens';
import {
  AgentConsoleScreen,
  DependencyExplorerScreen,
  ReportsScreen,
  SettingsScreen,
} from './views/AdvancedScreens';

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ id: ScreenId; title: string; icon: React.ReactNode }>;
}> = [
  {
    label: 'Engineering Intelligence',
    items: [
      { id: 'dashboard', title: 'Overview Dashboard', icon: <LayoutDashboard size={16} /> },
      { id: 'projects', title: 'Project Intelligence', icon: <FolderKanban size={16} /> },
      { id: 'investigate', title: 'Issue Investigation', icon: <Search size={16} /> },
      { id: 'risks', title: 'Risk Analysis', icon: <ShieldAlert size={16} /> },
    ],
  },
  {
    label: 'Collective Memory',
    items: [
      { id: 'decisions', title: 'Decision Explorer', icon: <GitCommit size={16} /> },
      { id: 'dependencies', title: 'Dependency Explorer', icon: <Network size={16} /> },
      { id: 'agent', title: 'Rovo Agent & MCP', icon: <Bot size={16} /> },
    ],
  },
  {
    label: 'Governance & Setup',
    items: [
      { id: 'reports', title: 'Reports', icon: <FileBarChart2 size={16} /> },
      { id: 'settings', title: 'Settings & Integrations', icon: <Settings size={16} /> },
    ],
  },
];

export function App() {
  const [boot, setBoot] = useState<BootContext | null>(null);
  const [screen, setScreen] = useState<ScreenId>('dashboard');
  const [projects, setProjects] = useState<Array<{ key: string; name: string }>>([]);
  const [selectedProject, setSelectedProject] = useState<string>('SHIP');
  const [selectedIssueKey, setSelectedIssueKey] = useState<string>('SHIP-101');
  const [intel, setIntel] = useState<ProjectIntelligenceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadIntelligence(projectKey?: string) {
    setLoading(true);
    setError(null);
    try {
      const projRes = await callResolver<{
        projects: Array<{ key: string; name: string }>;
      }>('getProjects');
      setProjects(projRes.projects);
      const targetProj = projectKey || projRes.projects[0]?.key || 'SHIP';
      setSelectedProject(targetProj);
      const intelRes = await callResolver<ProjectIntelligenceReport>('getProjectIntelligence', {
        projectKey: targetProj,
      });
      setIntel(intelRes);
      if (intelRes.issues.length > 0 && !intelRes.issues.some((i) => i.key === selectedIssueKey)) {
        setSelectedIssueKey(intelRes.issues[0].key);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SHIPMIND intelligence');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void (async () => {
      const ctx = await detectBootContext();
      setBoot(ctx);
      if (
        ctx.moduleKey === 'jira:globalPage' ||
        (!ctx.moduleKey.includes('issuePanel') && !ctx.moduleKey.includes('Byline'))
      ) {
        await loadIntelligence(ctx.projectKey);
      } else {
        setLoading(false);
      }
    })();
  }, []);

  if (!boot) {
    return <div style={{ padding: 24, color: '#44546F' }}>Initializing SHIPMIND AI...</div>;
  }

  if (boot.moduleKey.includes('issuePanel')) {
    return <JiraIssuePanelView issueKey={boot.issueKey || 'SHIP-101'} />;
  }

  if (boot.moduleKey.includes('Byline') || boot.moduleKey.includes('byline')) {
    return <ConfluenceBylineView pageId={boot.confluencePageId || '88001'} />;
  }

  function handleInvestigateIssue(issueKey: string) {
    setSelectedIssueKey(issueKey);
    setScreen('investigate');
  }

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand-header">
          <div className="brand-mark">SM</div>
          <div>
            <div className="brand-title">SHIPMIND AI</div>
            <div className="brand-subtitle">Context Intelligence</div>
          </div>
        </div>

        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="nav-group-label">{group.label}</div>
            {group.items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${screen === item.id ? 'active' : ''}`}
                onClick={() => setScreen(item.id)}
              >
                {item.icon}
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        ))}
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <label style={{ fontSize: 12.5, fontWeight: 600, color: '#44546F', display: 'flex', alignItems: 'center', gap: 8 }}>
              Workspace Project:
              <select
                className="select"
                style={{ width: 240 }}
                value={selectedProject}
                onChange={(e) => void loadIntelligence(e.target.value)}
              >
                {projects.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.key} — {p.name}
                  </option>
                ))}
              </select>
            </label>
            {intel && (
              <span className={`lozenge ${intel.dataMode === 'live' ? 'lozenge-success' : 'lozenge-info'}`}>
                {intel.dataMode === 'live' ? 'Live Atlassian Cloud' : 'Demo Workspace'}
              </span>
            )}
            {!boot.isForgeIframe && (
              <span className="lozenge lozenge-neutral">Local Browser Preview</span>
            )}
          </div>
          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void loadIntelligence(selectedProject)}
              disabled={loading}
            >
              <RefreshCw size={13} /> {loading ? 'Refreshing...' : 'Refresh Data'}
            </button>
          </div>
        </header>

        <main className="content-container">
          {error && (
            <div className="banner banner-danger" style={{ marginBottom: 16 }}>
              <span>{error}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void loadIntelligence(selectedProject)}
              >
                Retry
              </button>
            </div>
          )}

          {loading && !intel ? (
            <div className="card">Analyzing Jira, Confluence, Decision Memory, and Teamwork Graph...</div>
          ) : intel ? (
            <>
              {screen === 'dashboard' && (
                <OverviewDashboardScreen
                  intel={intel}
                  onNavigate={setScreen}
                  onInvestigateIssue={handleInvestigateIssue}
                />
              )}
              {screen === 'projects' && (
                <ProjectIntelligenceScreen
                  intel={intel}
                  onInvestigateIssue={handleInvestigateIssue}
                />
              )}
              {screen === 'investigate' && (
                <IssueInvestigationScreen
                  initialIssueKey={selectedIssueKey}
                  availableIssues={intel.issues.map((i) => ({ key: i.key, summary: i.summary }))}
                  onSelectIssueKey={setSelectedIssueKey}
                />
              )}
              {screen === 'risks' && (
                <RiskAnalysisScreen
                  intel={intel}
                  onInvestigateIssue={handleInvestigateIssue}
                  onRefresh={() => loadIntelligence(selectedProject)}
                />
              )}
              {screen === 'decisions' && (
                <DecisionExplorerScreen onRefresh={() => loadIntelligence(selectedProject)} />
              )}
              {screen === 'dependencies' && (
                <DependencyExplorerScreen
                  intel={intel}
                  onInvestigateIssue={handleInvestigateIssue}
                />
              )}
              {screen === 'agent' && (
                <AgentConsoleScreen
                  intel={intel}
                  onInvestigateIssue={handleInvestigateIssue}
                />
              )}
              {screen === 'reports' && (
                <ReportsScreen intel={intel} onInvestigateIssue={handleInvestigateIssue} />
              )}
              {screen === 'settings' && (
                <SettingsScreen onRefresh={() => loadIntelligence(selectedProject)} />
              )}
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
export default App;
