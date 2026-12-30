/**
 * Renders a component the way the app does: inside a Redux store, the site theme and a router.
 * Each call gets its own store, so one test never sees another test's state.
 */
import { useMemo, type ReactElement, type ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { useAppSelector } from '@/app/hooks';
import { makeStore, type AppStore, type RootState } from '@/app/store';
import { buildAppTheme } from '@/shared/theme/theme';

function Themed({ children }: { children: ReactNode }) {
  const colorMode = useAppSelector((s) => s.ui.colorMode);
  const theme = useMemo(() => buildAppTheme(colorMode), [colorMode]);
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}

export interface RenderOptions {
  /** Address the page opens at. */
  route?: string;
  /** Start values for parts of the store. */
  preloadedState?: Partial<RootState>;
}

export interface RenderedApp extends RenderResult {
  store: AppStore;
  user: UserEvent;
}

export function renderWithProviders(ui: ReactElement, options: RenderOptions = {}): RenderedApp {
  const store = makeStore(options.preloadedState);
  // No pause between keystrokes: a test that types a few hundred characters otherwise takes
  // seconds on a slow CI machine and can run into the time limit.
  const user = userEvent.setup({ delay: null });
  const view = render(
    <Provider store={store}>
      <Themed>
        <MemoryRouter initialEntries={[options.route ?? '/']}>{ui}</MemoryRouter>
      </Themed>
    </Provider>,
  );
  return { ...view, store, user };
}
