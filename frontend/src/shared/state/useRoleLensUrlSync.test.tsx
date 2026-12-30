import { act, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { setRoleLens } from '@/shared/state/uiSlice';
import { renderWithProviders } from '@/test/render';
import { useRoleLensUrlSync } from './useRoleLensUrlSync';

function Page() {
  useRoleLensUrlSync();
  const location = useLocation();
  return <span data-testid="address">{`${location.pathname}${location.search}`}</span>;
}

const address = (): string => screen.getByTestId('address').textContent ?? '';

describe('role view and the address stay in step', () => {
  it('a link with ?role= opens that role view', async () => {
    const { store } = renderWithProviders(<Page />, { route: '/?role=fde' });
    await waitFor(() => expect(store.getState().ui.activeRoleLens).toBe('fde'));
    expect(address()).toBe('/?role=fde');
  });

  it('picking a role writes it into the address, and "all" removes it again', async () => {
    const { store } = renderWithProviders(<Page />, { route: '/' });
    act(() => {
      store.dispatch(setRoleLens('frontend'));
    });
    await waitFor(() => expect(address()).toBe('/?role=frontend'));
    act(() => {
      store.dispatch(setRoleLens('all'));
    });
    await waitFor(() => expect(address()).toBe('/'));
  });

  it('keeps other parts of the address when it adds the role', async () => {
    const { store } = renderWithProviders(<Page />, { route: '/?studio=1' });
    act(() => {
      store.dispatch(setRoleLens('mern'));
    });
    await waitFor(() => expect(address()).toContain('role=mern'));
    expect(address()).toContain('studio=1');
  });

  it('ignores a role name it does not know', async () => {
    const { store } = renderWithProviders(<Page />, { route: '/?role=ceo' });
    await waitFor(() => expect(address()).not.toBe(''));
    expect(store.getState().ui.activeRoleLens).toBe('all');
  });

  it('leaves the owner area alone', async () => {
    const { store } = renderWithProviders(<Page />, { route: '/admin/login?role=fde' });
    await waitFor(() => expect(address()).toBe('/admin/login?role=fde'));
    expect(store.getState().ui.activeRoleLens).toBe('all');
  });
});
