import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useStageActive } from '@/three/quality/useStageActive';

type Callback = (entries: { isIntersecting: boolean }[]) => void;

/** A stand-in for the browser's "is it on screen" watcher that the test can trigger. */
function installWatcher() {
  const watchers: { callback: Callback; observed: Element[]; disconnected: boolean }[] = [];
  class Watcher {
    private readonly record: (typeof watchers)[number];
    constructor(callback: Callback) {
      this.record = { callback, observed: [], disconnected: false };
      watchers.push(this.record);
    }
    observe(element: Element): void {
      this.record.observed.push(element);
    }
    disconnect(): void {
      this.record.disconnected = true;
    }
  }
  vi.stubGlobal('IntersectionObserver', Watcher);
  return watchers;
}

function Stage() {
  const { ref, active } = useStageActive<HTMLDivElement>();
  return (
    <div ref={ref} data-testid="stage">
      {active ? 'drawing' : 'paused'}
    </div>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
});

describe('useStageActive', () => {
  it('draws while the stage is on screen and pauses when it scrolls away', () => {
    const watchers = installWatcher();
    render(<Stage />);
    const stage = screen.getByTestId('stage');
    expect(stage).toHaveTextContent('drawing');
    expect(watchers[0]?.observed).toEqual([stage]);

    act(() => watchers[0]?.callback([{ isIntersecting: false }]));
    expect(stage).toHaveTextContent('paused');
    act(() => watchers[0]?.callback([{ isIntersecting: true }]));
    expect(stage).toHaveTextContent('drawing');
  });

  it('pauses while the browser tab is in the background', () => {
    installWatcher();
    render(<Stage />);
    const stage = screen.getByTestId('stage');
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(stage).toHaveTextContent('paused');

    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(stage).toHaveTextContent('drawing');
  });

  it('starts paused when the page is opened in a background tab', () => {
    installWatcher();
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    render(<Stage />);
    expect(screen.getByTestId('stage')).toHaveTextContent('paused');
  });

  it('stops watching when the stage leaves the page', () => {
    const watchers = installWatcher();
    const view = render(<Stage />);
    view.unmount();
    expect(watchers[0]?.disconnected).toBe(true);
  });

  it('keeps drawing in a browser that has no on-screen watcher', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(<Stage />);
    expect(screen.getByTestId('stage')).toHaveTextContent('drawing');
  });
});
