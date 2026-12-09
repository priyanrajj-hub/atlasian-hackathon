import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@forge/bridge', () => ({
  view: {
    getContext: vi.fn().mockRejectedValue(new Error('Not in Forge iframe')),
  },
  invoke: vi.fn(),
  router: {
    open: vi.fn(),
  },
}));

import { App } from '../App';
import { ConfluenceBylineView } from '../views/ConfluenceBylineView';
import { JiraIssuePanelView } from '../views/JiraIssuePanelView';

describe('SHIPMIND AI Custom UI integration', () => {
  it('renders Executive Overview and navigates across all 9 Enterprise Console screens', async () => {
    render(<App />);

    // 1. Overview Dashboard
    await waitFor(() => {
      expect(screen.getByText('Executive Delivery Overview')).toBeInTheDocument();
    });
    expect(screen.getByText('Delivery Confidence Index')).toBeInTheDocument();

    // 2. Project Intelligence
    fireEvent.click(screen.getByRole('button', { name: /Project Intelligence/i }));
    await waitFor(() => {
      expect(screen.getByText(/Project Intelligence — SHIP/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Teamwork Graph Context Discovery/i)).toBeInTheDocument();

    // 3. Issue Investigation
    fireEvent.click(screen.getByRole('button', { name: /Issue Investigation/i }));
    await waitFor(() => {
      expect(screen.getByText(/Issue Context Investigation/i)).toBeInTheDocument();
      expect(screen.getByText(/Why This Task Matters/i)).toBeInTheDocument();
    });

    // 4. Risk Analysis
    fireEvent.click(screen.getByRole('button', { name: /Risk Analysis/i }));
    await waitFor(() => {
      expect(screen.getByText('Engineering Risk Intelligence')).toBeInTheDocument();
    });

    // 5. Decision Explorer + Conflict Checker
    fireEvent.click(screen.getByRole('button', { name: /Decision Explorer/i }));
    await waitFor(() => {
      expect(screen.getByText('Decision Memory & Conflict Explorer')).toBeInTheDocument();
    });
    const proposedInput = screen.getByPlaceholderText(/Store stateful Redis session/i);
    fireEvent.change(proposedInput, {
      target: { value: 'Store stateful Redis session on every request' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Search & Check Conflicts/i }));
    await waitFor(() => {
      expect(screen.getByText(/Detected Decision Conflicts/i)).toBeInTheDocument();
    });

    // 6. Dependency Explorer
    fireEvent.click(screen.getByRole('button', { name: /Dependency Explorer/i }));
    await waitFor(() => {
      expect(screen.getByText('Dependency & Blast-Radius Explorer')).toBeInTheDocument();
    });

    // 7. Rovo Agent & MCP Console + Execution
    fireEvent.click(screen.getByRole('button', { name: /Rovo Agent & MCP/i }));
    await waitFor(() => {
      expect(screen.getByText('Rovo Engineering Agent & MCP Console')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Execute/i }));
    await waitFor(() => {
      expect(screen.getAllByText('find_related_decisions').length).toBeGreaterThanOrEqual(1);
    });

    // 8. Reports
    fireEvent.click(screen.getByRole('button', { name: /^Reports$/i }));
    await waitFor(() => {
      expect(screen.getByText('Executive Delivery Reports')).toBeInTheDocument();
    });

    // 9. Settings & Integrations
    fireEvent.click(screen.getByRole('button', { name: /Settings & Integrations/i }));
    await waitFor(() => {
      expect(screen.getByText('Settings, Security & Integrations')).toBeInTheDocument();
    });
  });

  it('renders embedded Jira Issue Panel and allows opening Log Decision form', async () => {
    render(<JiraIssuePanelView issueKey="SHIP-101" />);

    await waitFor(() => {
      expect(screen.getByText('SHIPMIND Context & Decision Memory')).toBeInTheDocument();
    });
    expect(screen.getByText('Why This Task Matters')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Log Decision/i }));
    expect(screen.getByText(/Record Technical Decision for SHIP-101/i)).toBeInTheDocument();
  });

  it('renders embedded Confluence Byline View with freshness and linked decisions', async () => {
    render(<ConfluenceBylineView pageId="88001" />);

    await waitFor(() => {
      expect(
        screen.getByText(/ADR-002: Stateless Edge JWT Authentication Architecture/i)
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Linked Technical Decisions/i)).toBeInTheDocument();
  });
});
