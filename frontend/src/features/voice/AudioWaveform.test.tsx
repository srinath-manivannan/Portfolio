import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { viewport } from '@/test/viewport';
import { AudioWaveform } from './AudioWaveform';

function installCanvas() {
  const context = {
    fillStyle: '',
    clearRect: vi.fn(),
    setTransform: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
  };
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    writable: true,
    value: () => context,
  });
  return context;
}

describe('AudioWaveform', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  });
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, writable: true, value: () => null });
  });

  it('draws the resting bars once and then stops: no animation loop while idle', () => {
    const context = installCanvas();
    render(<AudioWaveform active={false} mode="idle" />);
    vi.advanceTimersByTime(50);
    const afterFirstFrame = context.clearRect.mock.calls.length;
    expect(afterFirstFrame).toBeGreaterThanOrEqual(1);
    vi.advanceTimersByTime(500);
    expect(context.clearRect.mock.calls.length).toBe(afterFirstFrame);
    expect(context.fill.mock.calls.length).toBe(42 * afterFirstFrame);
  });

  it('animates while listening or speaking, in a colour for each', () => {
    const context = installCanvas();
    const view = render(<AudioWaveform active mode="listening" />);
    vi.advanceTimersByTime(200);
    expect(context.clearRect.mock.calls.length).toBeGreaterThan(3);
    expect(context.fillStyle).toBe('#10B981');
    view.rerender(<AudioWaveform active mode="speaking" />);
    vi.advanceTimersByTime(100);
    expect(context.fillStyle).toBe('#818CF8');
  });

  it('stops drawing when it leaves the page', () => {
    const context = installCanvas();
    const view = render(<AudioWaveform active mode="listening" />);
    vi.advanceTimersByTime(100);
    view.unmount();
    const drawn = context.clearRect.mock.calls.length;
    vi.advanceTimersByTime(500);
    expect(context.clearRect.mock.calls.length).toBe(drawn);
  });

  it('stays still for a visitor who asked for less motion, but still shows the state colour', () => {
    viewport.reducedMotion = true;
    const context = installCanvas();
    render(<AudioWaveform active mode="speaking" />);
    vi.advanceTimersByTime(50);
    const drawn = context.clearRect.mock.calls.length;
    expect(drawn).toBeGreaterThanOrEqual(1);
    vi.advanceTimersByTime(500);
    expect(context.clearRect.mock.calls.length).toBe(drawn);
    expect(context.fillStyle).toBe('#818CF8');
  });

  it('is sized to the screen density so the bars are sharp, and is hidden from screen readers', () => {
    const context = installCanvas();
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 2 });
    const view = render(<AudioWaveform active={false} mode="idle" />);
    const canvas = view.container.querySelector('canvas');
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    // The simulated page reports no width, so the 520 px default is used: 520 x 76 at 2x.
    expect(canvas?.width).toBe(1040);
    expect(canvas?.height).toBe(152);
    expect(context.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 1 });
  });

  it('falls back to plain bars where rounded ones are not supported, and survives no canvas at all', () => {
    const context = installCanvas();
    Reflect.deleteProperty(context, 'roundRect');
    render(<AudioWaveform active={false} mode="idle" />);
    vi.advanceTimersByTime(50);
    expect(context.fillRect).toHaveBeenCalled();

    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, writable: true, value: () => null });
    expect(() => render(<AudioWaveform active mode="speaking" />)).not.toThrow();
  });
});
