import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { viewport } from '@/test/viewport';
import { CountUp } from './CountUp';
import { Reveal } from './Reveal';

/** An observer the test controls: `show()` reports the watched element as on screen. */
function installObserver() {
  const watchers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
  const disconnect = vi.fn();
  class Controlled {
    constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
      watchers.push(callback);
    }
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {
      disconnect();
    }
  }
  vi.stubGlobal('IntersectionObserver', Controlled);
  return {
    disconnect,
    show: (isIntersecting = true) => act(() => watchers.forEach((notify) => notify([{ isIntersecting }]))),
  };
}

describe('Reveal', () => {
  it('keeps content hidden until it scrolls into view, then shows it once', () => {
    const observer = installObserver();
    render(
      <Reveal delay={120}>
        <p>Project card</p>
      </Reveal>,
    );
    const box = screen.getByText('Project card').parentElement as HTMLElement;
    expect(box).toHaveAttribute('data-revealed', 'false');
    observer.show(false);
    expect(box).toHaveAttribute('data-revealed', 'false');
    observer.show();
    expect(box).toHaveAttribute('data-revealed', 'true');
    expect(box.style.transitionDelay).toBe('120ms');
    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('shows content straight away in a browser that cannot watch scrolling', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    render(
      <Reveal>
        <p>Always visible</p>
      </Reveal>,
    );
    expect(screen.getByText('Always visible').parentElement).toHaveAttribute('data-revealed', 'true');
  });
});

describe('CountUp', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('gives screen readers the final value at all times', () => {
    installObserver();
    render(<CountUp value="97.5%" />);
    expect(screen.getByText('97.5%', { selector: '.sr-only' })).toBeInTheDocument();
  });

  it('counts up once the number is on screen and ends exactly on the value', () => {
    const observer = installObserver();
    const { container } = render(<CountUp value="992" durationMs={1000} />);
    const shown = (): string => container.querySelector('[aria-hidden="true"]')?.textContent ?? '';
    observer.show();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    const midway = Number(shown().replace(/[^\d.]/g, ''));
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(992);
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(shown()).toBe('992');
  });

  it('shows the final value at once for visitors who asked for less motion', () => {
    viewport.reducedMotion = true;
    const observer = installObserver();
    const { container } = render(<CountUp value="~420 ms" />);
    observer.show();
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('~420 ms');
  });

  it('leaves text that is not a number as it is', () => {
    const observer = installObserver();
    const { container } = render(<CountUp value="15+ states" />);
    observer.show();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('15+ states');
  });
});
