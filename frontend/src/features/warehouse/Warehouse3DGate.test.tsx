import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface CanvasProps {
  quality: { tier: string; shadows: boolean; maxDpr: number };
  active: boolean;
  cameraPreset: string;
}

// The real canvas draws with WebGL. This stand-in shows what the page asks of it.
vi.mock('@/features/warehouse/WarehouseCanvas3D', () => ({
  default: (props: CanvasProps) => (
    <div
      data-testid="warehouse-3d"
      data-tier={props.quality.tier}
      data-shadows={String(props.quality.shadows)}
      data-active={String(props.active)}
      data-camera={props.cameraPreset}
    />
  ),
}));

import { setBackendAvailable } from '@/shared/api/httpClient';
import { renderWithProviders } from '@/test/render';
import { viewport } from '@/test/viewport';
import WarehouseLab from './WarehouseLab';

function setDevice({ webgl = true, cores = 8, memoryGb = 8 } = {}): void {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    writable: true,
    value: (kind: string) => (webgl && kind.startsWith('webgl') ? {} : null),
  });
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: cores });
  Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: memoryGb });
}

beforeEach(() => {
  setBackendAvailable(false);
});

afterEach(() => {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, writable: true, value: () => null });
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});

describe('Warehouse demo: when the 3D view starts', () => {
  it('a capable device gets 3D straight away, with shadows', async () => {
    setDevice({ cores: 8, memoryGb: 8 });
    renderWithProviders(<WarehouseLab />);
    const canvas = await screen.findByTestId('warehouse-3d');
    expect(canvas).toHaveAttribute('data-tier', 'full');
    expect(canvas).toHaveAttribute('data-shadows', 'true');
    expect(screen.queryByRole('button', { name: 'View in 3D' })).not.toBeInTheDocument();
  });

  it('a mid-range phone gets a lighter 3D view without shadows', async () => {
    setDevice({ cores: 8, memoryGb: 4 });
    viewport.coarsePointer = true;
    renderWithProviders(<WarehouseLab />);
    const canvas = await screen.findByTestId('warehouse-3d');
    expect(canvas).toHaveAttribute('data-tier', 'lite');
    expect(canvas).toHaveAttribute('data-shadows', 'false');
  });

  it('a weak device gets the 2D plan and a button, and 3D only after the button', async () => {
    setDevice({ cores: 2, memoryGb: 2 });
    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByRole('group', { name: /2D warehouse floor plan/ });
    expect(screen.queryByTestId('warehouse-3d')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View in 3D' }));
    expect(await screen.findByTestId('warehouse-3d')).toHaveAttribute('data-tier', 'static');
  });

  it('a visitor who asked for less motion is not given 3D unasked', async () => {
    setDevice();
    viewport.reducedMotion = true;
    renderWithProviders(<WarehouseLab />);
    await screen.findByRole('group', { name: /2D warehouse floor plan/ });
    expect(screen.queryByTestId('warehouse-3d')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View in 3D' })).toBeInTheDocument();
  });

  it('without WebGL the page says so and offers no 3D button', async () => {
    setDevice({ webgl: false });
    renderWithProviders(<WarehouseLab />);
    expect(await screen.findByText(/WebGL is unavailable/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View in 3D' })).not.toBeInTheDocument();
  });

  it('stops drawing while the tab is in the background', async () => {
    setDevice();
    renderWithProviders(<WarehouseLab />);
    const canvas = await screen.findByTestId('warehouse-3d');
    expect(canvas).toHaveAttribute('data-active', 'true');
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      fireEvent(document, new Event('visibilitychange'));
    });
    expect(canvas).toHaveAttribute('data-active', 'false');
  });

  it('with the 3D view on, its own options appear and the heatmap switch is kept in the store', async () => {
    setDevice();
    const { user, store } = renderWithProviders(<WarehouseLab />);
    await screen.findByTestId('warehouse-3d');
    expect(screen.getByRole('group', { name: '3D camera angle' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Labels' })).toBeChecked();
    const before = store.getState().warehouse.heatmapMode;
    await user.click(screen.getByRole('checkbox', { name: 'Heatmap' }));
    expect(store.getState().warehouse.heatmapMode).toBe(!before);
  });

  it('the 3D options appear once a weak device switches 3D on', async () => {
    setDevice({ cores: 2, memoryGb: 2 });
    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByRole('group', { name: /2D warehouse floor plan/ });
    expect(screen.queryByRole('checkbox', { name: 'Heatmap' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View in 3D' }));
    expect(await screen.findByRole('checkbox', { name: 'Heatmap' })).toBeInTheDocument();
  });

  it('the camera buttons are passed on to the 3D view', async () => {
    setDevice();
    const { user } = renderWithProviders(<WarehouseLab />);
    const canvas = await screen.findByTestId('warehouse-3d');
    expect(canvas).toHaveAttribute('data-camera', 'iso');
    await user.click(screen.getByRole('button', { name: 'Top' }));
    expect(canvas).toHaveAttribute('data-camera', 'top');
  });
});
