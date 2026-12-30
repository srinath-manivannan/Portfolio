import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ArchitectureDiagram } from '@/features/systems/ArchitectureDiagram';
import { renderWithProviders } from '@/test/render';
import { setViewportWidth, viewport } from '@/test/viewport';

const NODES = [
  { id: 'q', label: 'User Query', sub: 'EN / TA / Tanglish', col: 0, row: 0 },
  { id: 'w', label: 'CF Worker', sub: 'Edge Router', col: 1, row: 0 },
  { id: 'e', label: 'Eval Gate', sub: '992 cases', col: 1, row: 1 },
];
const EDGES = [
  { from: 'q', to: 'w' },
  { from: 'w', to: 'e' },
];

describe('ArchitectureDiagram', () => {
  it('is one named picture with the flow written out for screen readers', () => {
    renderWithProviders(<ArchitectureDiagram nodes={NODES} edges={EDGES} title="Product Search" />);
    const picture = screen.getByRole('img', { name: 'Architecture diagram for Product Search' });
    const describedBy = picture.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy ?? '')).toHaveTextContent(
      'User Query to CF Worker. CF Worker to Eval Gate.',
    );
  });

  it('shows every box label and sub-label', () => {
    renderWithProviders(<ArchitectureDiagram nodes={NODES} edges={EDGES} title="Product Search" />);
    for (const node of NODES) {
      expect(screen.getByText(node.label)).toBeInTheDocument();
      expect(screen.getByText(node.sub)).toBeInTheDocument();
    }
  });

  it('runs left to right on a laptop and top to bottom on a phone', () => {
    setViewportWidth(1280);
    const wide = renderWithProviders(<ArchitectureDiagram nodes={NODES} edges={EDGES} title="Wide" />);
    expect(screen.getByRole('img', { name: /Wide/ })).toHaveAttribute('data-layout', 'horizontal');
    wide.unmount();

    setViewportWidth(390);
    renderWithProviders(<ArchitectureDiagram nodes={NODES} edges={EDGES} title="Narrow" />);
    const narrow = screen.getByRole('img', { name: /Narrow/ });
    expect(narrow).toHaveAttribute('data-layout', 'vertical');
    // Turned: 2 boxes across (rows 0 and 1), 2 down (columns 0 and 1).
    expect(narrow.getAttribute('viewBox')).toBe('0 0 312 174');
  });

  it('draws one arrow per link and skips a link to a box that does not exist', () => {
    renderWithProviders(
      <ArchitectureDiagram nodes={NODES} edges={[...EDGES, { from: 'q', to: 'nowhere' }]} title="Links" />,
    );
    expect(document.querySelectorAll('line.arch-edge-flow')).toHaveLength(2);
  });

  it('has no moving dots for a visitor who asked for less motion', () => {
    viewport.reducedMotion = true;
    renderWithProviders(<ArchitectureDiagram nodes={NODES} edges={EDGES} title="Still" />);
    expect(document.querySelectorAll('animateMotion')).toHaveLength(0);
  });

  it('moves one dot along each link otherwise', () => {
    renderWithProviders(<ArchitectureDiagram nodes={NODES} edges={EDGES} title="Moving" />);
    expect(document.querySelectorAll('animateMotion')).toHaveLength(2);
  });
});
