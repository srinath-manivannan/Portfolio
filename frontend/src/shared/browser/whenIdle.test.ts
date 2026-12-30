// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { whenIdle } from '@/shared/browser/whenIdle';

describe('whenIdle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(window, 'requestIdleCallback');
    Reflect.deleteProperty(window, 'cancelIdleCallback');
  });

  it('uses the browser idle signal when there is one, with a latest time', () => {
    const request = vi.fn(() => 7);
    const cancel = vi.fn();
    Object.defineProperty(window, 'requestIdleCallback', { configurable: true, value: request });
    Object.defineProperty(window, 'cancelIdleCallback', { configurable: true, value: cancel });
    const task = vi.fn();

    const stop = whenIdle(task, 1500);
    expect(request).toHaveBeenCalledWith(task, { timeout: 1500 });
    expect(task).not.toHaveBeenCalled();
    stop();
    expect(cancel).toHaveBeenCalledWith(7);
  });

  it('falls back to a short delay where the browser has no idle signal', () => {
    const task = vi.fn();
    whenIdle(task);
    expect(task).not.toHaveBeenCalled();
    vi.advanceTimersByTime(199);
    expect(task).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('a cancelled task never runs', () => {
    const task = vi.fn();
    const stop = whenIdle(task);
    stop();
    vi.advanceTimersByTime(5000);
    expect(task).not.toHaveBeenCalled();
  });
});
