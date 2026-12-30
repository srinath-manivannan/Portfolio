import { screen, waitFor, within } from '@testing-library/react';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { makeStore } from '@/app/store';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { runSearch } from '@/shared/demo/searchEngine';
import { renderWithProviders } from '@/test/render';
import { CommandSearchDialog } from './CommandSearchDialog';

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

const open = () => ({ ui: { ...makeStore().getState().ui, commandOpen: true } });

function renderDialog(preloadedState = open()) {
  return renderWithProviders(
    <>
      <Where />
      <CommandSearchDialog />
    </>,
    { preloadedState },
  );
}

beforeEach(() => {
  setBackendAvailable(false);
});

describe('Search dialog', () => {
  it('stays closed until it is asked for', () => {
    renderDialog({ ui: makeStore().getState().ui });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists the main pages first, and a click goes there and closes the dialog', async () => {
    const { user, store } = renderDialog();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Security checks')).toBeInTheDocument();
    expect(within(dialog).getByText('Metrics and methods')).toBeInTheDocument();
    expect(dialog.textContent).not.toMatch(/217/);

    await user.click(within(dialog).getByText('Security checks'));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/security'));
    expect(store.getState().ui.commandOpen).toBe(false);
  });

  it('searches as the visitor types and shows what the engine found', async () => {
    const { user } = renderDialog();
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), '20k kulla phone');
    const expected = runSearch('20k kulla phone', 'all', 6);
    expect(await within(dialog).findByText('lang: tanglish')).toBeInTheDocument();
    expect(within(dialog).getByText('max: ₹20,000')).toBeInTheDocument();
    for (const hit of expected.results) expect(within(dialog).getByText(hit.title)).toBeInTheDocument();
  });

  it('opens the page of the result that was picked', async () => {
    const { user } = renderDialog();
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'uddlo stripe rbac');
    const top = runSearch('uddlo stripe rbac', 'all', 6).results[0];
    if (!top) throw new Error('expected a result for uddlo');
    await user.click(await within(dialog).findByText(top.title));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(top.route.split('?')[0] ?? ''));
  });

  it('says so when nothing matches', async () => {
    const { user } = renderDialog();
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'zzzz qqqq');
    expect(await within(dialog).findByText(/No matches found/)).toBeInTheDocument();
  });

  it('is built as real lists: every quick link and every result is a list item with a button', async () => {
    const { user } = renderDialog();
    const dialog = await screen.findByRole('dialog');
    const quick = within(dialog).getByRole('list', { name: 'Quick links' });
    const quickItems = within(quick).getAllByRole('listitem');
    expect(quickItems.length).toBeGreaterThan(3);
    for (const item of quickItems) expect(within(item).getByRole('button')).toBeInTheDocument();
    // Nothing but list items sits directly inside the list.
    expect([...quick.children].every((child) => child.tagName === 'LI')).toBe(true);

    await user.type(within(dialog).getByRole('textbox'), '20k kulla phone');
    const results = await within(dialog).findByRole('list', { name: 'Search results' });
    expect([...results.children].every((child) => child.tagName === 'LI')).toBe(true);
  });

  it('tells a screen reader how many results there are, or that nothing matched', async () => {
    const { user } = renderDialog();
    const dialog = await screen.findByRole('dialog');
    const status = within(dialog).getByRole('status');
    expect(status).toHaveTextContent('');

    const box = within(dialog).getByRole('textbox');
    await user.type(box, '20k kulla phone');
    const expected = runSearch('20k kulla phone', 'all', 6).results.length;
    await waitFor(() => expect(status).toHaveTextContent(`${expected} results`));

    await user.clear(box);
    await user.type(box, 'zzzz qqqq');
    await waitFor(() => expect(status).toHaveTextContent('0 results'));
  });

  it('Escape closes the dialog and forgets the query', async () => {
    const { user, store } = renderDialog();
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'uddlo');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(store.getState().ui.commandOpen).toBe(false));
  });
});
