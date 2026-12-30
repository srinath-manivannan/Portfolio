import { screen, waitFor } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { renderWithProviders } from '@/test/render';
import LabsPage from './LabsPage';

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

function renderLabs(route: string) {
  return renderWithProviders(
    <>
      <Where />
      <Routes>
        <Route path="/labs/:labId" element={<LabsPage />} />
      </Routes>
    </>,
    { route },
  );
}

beforeEach(() => {
  setBackendAvailable(false);
});

describe('Demo tabs page', () => {
  it('shows the "how to read these demos" key above every demo', async () => {
    renderLabs('/labs/search');
    expect(screen.getByRole('heading', { name: 'How to read these demos' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Multilingual Product Search' })).toBeInTheDocument();
  });

  it('opens the demo named in the address', async () => {
    renderLabs('/labs/rag');
    expect(screen.getByRole('tab', { name: 'RAG & Failover' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('heading', { name: /RAG Retrieval & Failover Logic/ })).toBeInTheDocument();
  });

  it('a tab click changes the address, so each demo has its own link', async () => {
    const { user } = renderLabs('/labs/search');
    await screen.findByRole('heading', { name: 'Multilingual Product Search' });
    await user.click(screen.getByRole('tab', { name: 'Extract & Triage' }));
    // The router applies a page change as a low-priority update, so wait for it.
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/labs/extract'));
    expect(await screen.findByText('Uddlo Freight Document Auto-Fill')).toBeInTheDocument();
  });

  it('an unknown demo name goes to the search demo and corrects the address', async () => {
    renderLabs('/labs/does-not-exist');
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/labs/search'));
    expect(screen.getByRole('tab', { name: 'AI Search' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('heading', { name: 'Multilingual Product Search' })).toBeInTheDocument();
  });

  it('the open demo sits in a tab panel named by its tab', async () => {
    renderLabs('/labs/voice');
    const tab = screen.getByRole('tab', { name: 'Voice & Dictate' });
    const panel = screen.getByRole('tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', tab.id);
    expect(tab).toHaveAttribute('aria-controls', panel.id);
    expect(panel).toHaveAccessibleName('Voice & Dictate');
  });

  it('has all five demos as tabs', () => {
    renderLabs('/labs/search');
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'AI Search',
      'RAG & Failover',
      'Voice & Dictate',
      '3D Warehouse',
      'Extract & Triage',
    ]);
  });
});
