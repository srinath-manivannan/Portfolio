import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { getWarehouseLayout, runFitCheck } from '@/shared/demo/warehouseEngine';
import { renderWithProviders } from '@/test/render';
import WarehouseLab from './WarehouseLab';

const LAYOUT = getWarehouseLayout();
/** The rack the demo opens with. */
const SELECTED = (() => {
  const rack = LAYOUT.racks.find((candidate) => candidate.id === 'R-A2');
  if (!rack) throw new Error('the layout no longer has rack R-A2');
  return rack;
})();
const DEFAULT_SKU = {
  skuName: 'OnePlus Nord CE4 Cartons',
  lengthCm: 42,
  widthCm: 30,
  heightCm: 24,
  weightKg: 4.5,
  quantity: 12,
};

beforeEach(() => {
  setBackendAvailable(false);
});

describe('Warehouse demo', () => {
  it('shows the layout totals and falls back to the 2D plan when there is no WebGL', async () => {
    renderWithProviders(<WarehouseLab />);
    expect(await screen.findByText(`${LAYOUT.racks.length} Racks`)).toBeInTheDocument();
    expect(screen.getByText(`Cap ${LAYOUT.totalCapacityL.toLocaleString()} L`)).toBeInTheDocument();
    expect(screen.getByText(/WebGL is unavailable/)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /2D warehouse floor plan/ })).toBeInTheDocument();
    expect(screen.getByText(`Rack ${SELECTED.id}`)).toBeInTheDocument();
    expect(screen.getByText(`${SELECTED.availableVolumeL} L free`)).toBeInTheDocument();
  });

  it('fit check recommends the rack the engine picks and shows the volume it needs', async () => {
    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    await user.click(screen.getByRole('button', { name: 'Compute Optimal Rack' }));
    const expected = runFitCheck(DEFAULT_SKU);
    expect(expected.fitsAnywhere).toBe(true);
    expect(
      await screen.findByText(
        `Best fit: ${expected.recommendedRackId} (${expected.requiredVolumeL} L / ${expected.requiredWeightKg} kg total). It is outlined in green in the plan.`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Runs in your browser')).toBeInTheDocument();
  });

  it('placing the stock raises that rack\'s used volume', async () => {
    const { user, store } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    await user.click(screen.getByRole('button', { name: 'Compute Optimal Rack' }));
    const expected = runFitCheck(DEFAULT_SKU);
    const rackId = expected.recommendedRackId ?? '';
    const before = store.getState().warehouse.layout.racks.find((r) => r.id === rackId)?.usedVolumeL ?? 0;

    await user.click(await screen.findByRole('button', { name: `Place Stock into ${rackId}` }));
    const after = store.getState().warehouse.layout.racks.find((r) => r.id === rackId)?.usedVolumeL ?? 0;
    expect(after).toBeCloseTo(before + expected.requiredVolumeL, 1);
    expect(screen.getByText(new RegExp(`^Placed 12× OnePlus Nord CE4 Cartons into ${rackId}`))).toBeInTheDocument();
  });

  it('says so when no rack can take the load', async () => {
    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    const quantity = screen.getByLabelText('Quantity');
    await user.clear(quantity);
    await user.type(quantity, '90000');
    await user.click(screen.getByRole('button', { name: 'Compute Optimal Rack' }));
    expect(await screen.findByText(/^No single rack fits /)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Place Stock into/ })).not.toBeInTheDocument();
  });

  it('adds a custom rack, selects it, and can delete it again', async () => {
    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    await user.click(screen.getByRole('button', { name: 'Add Rack' }));
    expect(screen.getByText(`${LAYOUT.racks.length + 1} Racks`)).toBeInTheDocument();
    expect(screen.getByText('Rack R-D1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete custom rack' }));
    expect(screen.getByText(`${LAYOUT.racks.length} Racks`)).toBeInTheDocument();
    expect(screen.queryByText('Rack R-D1')).not.toBeInTheDocument();
  });

  it('nudging moves the selected rack and Reset puts everything back', async () => {
    const { user, store } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    const rackX = (): number | undefined =>
      store.getState().warehouse.layout.racks.find((rack) => rack.id === SELECTED.id)?.x;
    await user.click(screen.getByRole('button', { name: 'Move rack right' }));
    expect(rackX()).toBeCloseTo(Math.min(7.0, SELECTED.x + 0.6), 2);

    await user.click(screen.getByRole('button', { name: 'Add Rack' }));
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(store.getState().warehouse.layout.racks).toHaveLength(LAYOUT.racks.length);
    expect(rackX()).toBe(SELECTED.x);
  });

  it('opens a printable QR label for the selected rack', async () => {
    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    await user.click(screen.getByRole('button', { name: 'Generate QR Bin Label' }));
    const dialog = await screen.findByRole('dialog', { name: 'Printable QR Bin Label' });
    expect(within(dialog).getByText(`Bin ${SELECTED.id} · ${SELECTED.zone}`)).toBeInTheDocument();
    expect(within(dialog).getByText(SELECTED.qrPayload)).toBeInTheDocument();
    // The code itself is a named picture, so a screen reader does not meet an unnamed image.
    expect(within(dialog).getByRole('img', { name: `QR code for Bin ${SELECTED.id} · ${SELECTED.zone}` })).toBeInTheDocument();

    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    await user.click(within(dialog).getByRole('button', { name: 'Print Label' }));
    expect(print).toHaveBeenCalledTimes(1);
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('exports the racks as a CSV file with one line per rack', async () => {
    let csv = '';
    const createUrl = vi.fn((blob: Blob) => {
      void blob.text().then((text) => (csv = text));
      return 'blob:manifest';
    });
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createUrl });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    await user.click(screen.getByRole('button', { name: 'Export CSV' }));
    expect(click).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(csv.split('\n')).toHaveLength(LAYOUT.racks.length + 1));
    expect(csv.split('\n')[0]).toMatch(/^RackID,Zone,X,Z,Levels/);
    click.mockRestore();
  });

  it('racks in the 2D plan are buttons: a click or the Enter key selects one', async () => {
    const { user, store } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    const other = LAYOUT.racks.find((rack) => rack.id !== SELECTED.id);
    if (!other) throw new Error('expected a second rack');
    const selected = screen.getByRole('button', { name: new RegExp(`^${SELECTED.id} V:`) });
    expect(selected).toHaveAttribute('aria-pressed', 'true');

    const target = screen.getByRole('button', { name: new RegExp(`^${other.id} V:`) });
    expect(target).toHaveAccessibleDescription(new RegExp(`^Rack in ${other.zone}\\. \\d+% of its volume`));
    expect(target).toHaveAttribute('aria-pressed', 'false');
    target.focus();
    await user.keyboard('{Enter}');
    expect(store.getState().warehouse.selectedRackId).toBe(other.id);
    expect(screen.getByText(`Rack ${other.id}`)).toBeInTheDocument();

    await user.click(selected);
    expect(store.getState().warehouse.selectedRackId).toBe(SELECTED.id);
  });

  it('the recommended rack says so in its description, and only that rack', async () => {
    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    await user.click(screen.getByRole('button', { name: 'Compute Optimal Rack' }));
    const expected = runFitCheck(DEFAULT_SKU);
    await screen.findByText(/^Best fit: /);
    for (const rack of LAYOUT.racks) {
      const button = screen.getByRole('button', { name: new RegExp(`^${rack.id} V:`) });
      const description = button.getAttribute('aria-describedby');
      const text = document.getElementById(description ?? '')?.textContent ?? '';
      expect(text.endsWith('Recommended for this item.')).toBe(rack.id === expected.recommendedRackId);
    }
  });

  it('without the 3D view, only the option the 2D plan uses is offered', async () => {
    renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    const options = screen.getByRole('group', { name: 'View options' });
    expect(within(options).getByRole('checkbox', { name: 'Robot path' })).toBeChecked();
    expect(within(options).queryByRole('checkbox', { name: 'Heatmap' })).not.toBeInTheDocument();
    expect(within(options).queryByRole('checkbox', { name: 'Labels' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '3D camera angle' })).not.toBeInTheDocument();
  });

  it('the robot path switch removes the pick path from the 2D plan', async () => {
    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    const plan = screen.getByRole('group', { name: /2D warehouse floor plan/ });
    const pathsBefore = plan.querySelectorAll('[data-pick-path]').length;
    expect(pathsBefore).toBeGreaterThan(0);
    await user.click(screen.getByRole('checkbox', { name: 'Robot path' }));
    expect(plan.querySelectorAll('[data-pick-path]')).toHaveLength(0);
  });

  it('the zone filter shows which zone is chosen and hides the other racks', async () => {
    const { user } = renderWithProviders(<WarehouseLab />);
    await screen.findByText(`${LAYOUT.racks.length} Racks`);
    const zones = screen.getByRole('group', { name: 'Show zone' });
    expect(within(zones).getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(within(zones).getByRole('button', { name: 'Zone B' }));
    expect(within(zones).getByRole('button', { name: 'Zone B' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(zones).getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false');
    const inPlan = screen.getAllByRole('button', { name: /^R-[A-D]\d V:/ });
    const zoneB = LAYOUT.racks.filter((rack) => rack.zone.startsWith('Zone B'));
    expect(inPlan).toHaveLength(zoneB.length);
  });

  it('names the demo as a planner with sample data, not a live twin of a real site', async () => {
    renderWithProviders(<WarehouseLab />);
    expect(await screen.findByRole('heading', { level: 2, name: '3D Warehouse Layout Planner' })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`^Sample warehouse: ${LAYOUT.facility}\\.`))).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/digital twin|updated live/i);
  });
});
