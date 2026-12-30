import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { useIsClient } from '@/shared/browser/useIsClient';
import { Reveal } from '@/shared/motion/Reveal';
import { usePrefersReducedMotion } from '@/shared/motion/usePrefersReducedMotion';
import { viewport } from '@/test/viewport';
import { useDeviceTier } from '@/three/quality/useDeviceTier';

function Probe() {
  const isClient = useIsClient();
  const reduced = usePrefersReducedMotion();
  const { settings, canStart3d } = useDeviceTier();
  return (
    <p data-testid="probe">
      {`client=${isClient} reduced=${reduced} tier=${settings.tier} can3d=${canStart3d}`}
    </p>
  );
}

function setStrongDevice(): void {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    writable: true,
    value: (kind: string) => (kind.startsWith('webgl') ? {} : null),
  });
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 });
  Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: 8 });
}

afterEach(() => {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, writable: true, value: () => null });
});

describe('what a component knows about the device while it is drawn to HTML', () => {
  it('assumes nothing: no motion preference, a still picture, no 3D offered', () => {
    setStrongDevice();
    viewport.reducedMotion = true;
    // Drawn to a string, the way the build step does it: even on this strong device with the
    // reduced-motion setting on, the output is the neutral one every visitor can start from.
    const html = renderToString(<Probe />);
    expect(html).toContain('client=false reduced=false tier=static can3d=false');
  });

  it('knows the real device from the first render when it is drawn in the browser', () => {
    setStrongDevice();
    viewport.reducedMotion = false;
    render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent('client=true reduced=false tier=full can3d=true');
  });

  it('respects the reduced-motion setting in the browser', () => {
    setStrongDevice();
    viewport.reducedMotion = true;
    render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent('client=true reduced=true tier=static can3d=true');
  });
});

describe('Reveal', () => {
  it('is drawn already shown in the HTML made at build time', () => {
    expect(renderToString(<Reveal>section</Reveal>)).toContain('data-revealed="true"');
  });

  it('starts hidden in the browser and waits to be scrolled into view', () => {
    const view = render(<Reveal>section</Reveal>);
    expect(view.container.querySelector('.reveal')).toHaveAttribute('data-revealed', 'false');
  });
});
