import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface StageProps {
  pose: string;
  active: boolean;
  spinNonce: number;
  allowOrbit: boolean;
  glbUrl: string | null;
  hairTint: string | null;
  quality: { tier: string };
  onAvatarReady: () => void;
}

const stage = vi.hoisted(() => ({ latest: null as StageProps | null }));

// The real stage draws with WebGL. This stand-in records what the hero asks it to show.
vi.mock('@/features/portfolio/HeroAvatar3DStage', () => ({
  default: (props: StageProps) => {
    stage.latest = props;
    return (
      <div
        data-testid="stage"
        data-pose={props.pose}
        data-active={String(props.active)}
        data-spin={props.spinNonce}
        data-tier={props.quality.tier}
      />
    );
  },
}));

import { renderWithProviders } from '@/test/render';
import { viewport } from '@/test/viewport';
import { AVATAR_ASSET } from './avatarConfig';
import { Hero3DShowcase } from './Hero3DShowcase';

function Where() {
  return <span data-testid="where">{useLocation().pathname}</span>;
}

interface Device {
  webgl?: boolean;
  cores?: number;
  memoryGb?: number;
}

function setDevice({ webgl = true, cores = 8, memoryGb = 8 }: Device = {}): void {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    writable: true,
    value: (kind: string) => (webgl && kind.startsWith('webgl') ? {} : null),
  });
  Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: cores });
  Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: memoryGb });
}

const renderHero = () =>
  renderWithProviders(
    <>
      <Where />
      <Hero3DShowcase />
    </>,
  );

/** Lets the "start when idle" timer run and the stage module load. */
async function waitForStage(): Promise<HTMLElement> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(800);
  });
  return screen.findByTestId('stage');
}

const avatarIsReady = (): void => {
  act(() => stage.latest?.onAvatarReady());
};

beforeEach(() => {
  stage.latest = null;
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  vi.useRealTimers();
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { configurable: true, writable: true, value: () => null });
});

describe('Hero character: picture first, 3D after', () => {
  it('shows the still picture at once, with a description for people who cannot see it', () => {
    setDevice();
    renderHero();
    const poster = screen.getByAltText('Srinath Manivannan, shown as a 3D character');
    expect(poster).toHaveAttribute('src', AVATAR_ASSET.poster);
    expect(poster).toHaveAttribute('data-hidden', 'false');
    // The picture is in the page's HTML from the start, so the browser finds it at once without
    // a hint. On a phone it sits below the first screen (measured: it starts at about 960 px on
    // a 844 px screen), so a fixed "high" would put it ahead of the files that make the page respond.
    expect(poster).not.toHaveAttribute('fetchpriority');
    expect(poster).not.toHaveAttribute('loading', 'lazy');
    // Its size is stated, so the page does not jump when the file arrives.
    expect(poster).toHaveAttribute('width', '520');
    expect(poster).toHaveAttribute('height', '580');
    expect(screen.queryByTestId('stage')).not.toBeInTheDocument();
    expect(screen.getByText('Srinath Manivannan')).toBeInTheDocument();
  });

  it('a capable device starts 3D by itself once the page is idle, and hides the picture when the model is ready', async () => {
    setDevice({ cores: 8, memoryGb: 8 });
    renderHero();
    const stageEl = await waitForStage();
    expect(stageEl).toHaveAttribute('data-tier', 'full');
    expect(screen.getByText('Loading 3D…')).toBeInTheDocument();
    expect(screen.getByAltText(/shown as a 3D character/)).toHaveAttribute('data-hidden', 'false');

    avatarIsReady();
    expect(screen.getByAltText(/shown as a 3D character/)).toHaveAttribute('data-hidden', 'true');
    expect(screen.getByText('Arriving…')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200);
    });
    expect(screen.getByText('Live Greeting · Drag to turn')).toBeInTheDocument();
    expect(stage.latest?.pose).toBe('wave');
    expect(stage.latest?.allowOrbit).toBe(true);
  });

  it('a weak device keeps the picture and offers a "View in 3D" button', async () => {
    setDevice({ cores: 2, memoryGb: 2 });
    const { user } = renderHero();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.queryByTestId('stage')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'View in 3D' }));
    expect(await screen.findByTestId('stage')).toHaveAttribute('data-tier', 'static');
    expect(screen.queryByRole('button', { name: 'View in 3D' })).not.toBeInTheDocument();
  });

  it('a visitor who asked for less motion is never given 3D unasked', async () => {
    setDevice({ cores: 8, memoryGb: 8 });
    viewport.reducedMotion = true;
    renderHero();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.queryByTestId('stage')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View in 3D' })).toBeInTheDocument();
  });

  it('without WebGL the picture stays, the 3D buttons are switched off and the page says why', async () => {
    setDevice({ webgl: false });
    const { user } = renderHero();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.queryByTestId('stage')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View in 3D' })).not.toBeInTheDocument();
    expect(screen.getByText('Still picture · no 3D in this browser')).toBeInTheDocument();
    for (const name of ['Wave Hi', 'Coding', 'Architect', 'At ease', '360° Spin']) {
      const button = screen.getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute('title', '3D is not available in this browser');
    }
    // The spoken greeting needs no 3D, so it stays usable.
    expect(screen.getByRole('button', { name: 'Hear Me' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Mute greeting voice' }));
    expect(screen.getByRole('button', { name: 'Unmute greeting voice' })).toBeInTheDocument();
  });

  it('keeps the pose buttons in the page from the start, so the hero does not grow when 3D begins', async () => {
    setDevice({ cores: 8, memoryGb: 8 });
    renderHero();
    // Before 3D: the buttons are there, usable, and none is marked as the current pose.
    const before = screen.getByRole('button', { name: 'Coding' });
    expect(before).toBeEnabled();
    expect(screen.queryAllByRole('button', { pressed: true })).toEqual([]);

    await waitForStage();
    avatarIsReady();
    // After 3D has started it is the very same button: nothing was added below the picture.
    expect(screen.getByRole('button', { name: 'Coding' })).toBe(before);
    expect(screen.getByRole('button', { name: 'At ease' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('on a weak device, pressing a pose is a way to ask for 3D: it starts in that pose, without the arrival', async () => {
    setDevice({ cores: 2, memoryGb: 2 });
    const { user } = renderHero();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(screen.queryByTestId('stage')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Coding' }));
    expect(await screen.findByTestId('stage')).toHaveAttribute('data-pose', 'laptop');
    expect(screen.queryByRole('button', { name: 'View in 3D' })).not.toBeInTheDocument();
    // Not marked as pressed until the character is really shown in that pose.
    expect(screen.getByRole('button', { name: 'Coding' })).toHaveAttribute('aria-pressed', 'false');
    avatarIsReady();
    expect(screen.getByRole('button', { name: 'Coding' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText('Arriving…')).not.toBeInTheDocument();
  });

  it('on a weak device, "360° Spin" also starts 3D', async () => {
    setDevice({ cores: 2, memoryGb: 2 });
    const { user } = renderHero();
    await user.click(screen.getByRole('button', { name: '360° Spin' }));
    expect(await screen.findByTestId('stage')).toHaveAttribute('data-spin', '1');
  });

  it('a touch screen is not told to drag', async () => {
    setDevice();
    viewport.coarsePointer = true;
    renderHero();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    const start = screen.queryByRole('button', { name: 'View in 3D' });
    if (start) fireEvent.click(start);
    await screen.findByTestId('stage');
    avatarIsReady();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200);
    });
    expect(screen.getByText('Live Greeting')).toBeInTheDocument();
    expect(stage.latest?.allowOrbit).toBe(false);
  });
});

describe('Hero character: controls', () => {
  async function started() {
    setDevice();
    const view = renderHero();
    await waitForStage();
    avatarIsReady();
    return view;
  }

  it('a pose button changes the pose and is marked as pressed', async () => {
    const { user } = await started();
    await user.click(screen.getByRole('button', { name: 'Coding' }));
    expect(screen.getByRole('button', { name: 'Coding' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Wave Hi' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('stage')).toHaveAttribute('data-pose', 'laptop');
    expect(screen.getByText('Building AI · Drag to turn')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'At ease' }));
    expect(screen.getByTestId('stage')).toHaveAttribute('data-pose', 'walk');
  });

  it('"360° Spin" asks the stage for one more turn each time', async () => {
    const { user } = await started();
    expect(screen.getByTestId('stage')).toHaveAttribute('data-spin', '0');
    await user.click(screen.getByRole('button', { name: '360° Spin' }));
    await user.click(screen.getByRole('button', { name: '360° Spin' }));
    expect(screen.getByTestId('stage')).toHaveAttribute('data-spin', '2');
  });

  it('pauses drawing while the tab is in the background', async () => {
    await started();
    expect(screen.getByTestId('stage')).toHaveAttribute('data-active', 'true');
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    fireEvent(document, new Event('visibilitychange'));
    expect(screen.getByTestId('stage')).toHaveAttribute('data-active', 'false');
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    fireEvent(document, new Event('visibilitychange'));
    expect(screen.getByTestId('stage')).toHaveAttribute('data-active', 'true');
  });

  it('the mute button says what it will do', async () => {
    const { user } = await started();
    await user.click(screen.getByRole('button', { name: 'Mute greeting voice' }));
    expect(screen.getByRole('button', { name: 'Unmute greeting voice' })).toBeInTheDocument();
  });

  it('"Hear Me" opens the voice demo when the browser has no speech voice', async () => {
    const { user } = await started();
    await user.click(screen.getByRole('button', { name: 'Hear Me' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/labs/voice'));
  });

  it('the model loader is a developer tool: hidden unless the address has ?studio', async () => {
    await started();
    expect(screen.queryByRole('button', { name: 'Load .GLB' })).not.toBeInTheDocument();
    expect(stage.latest?.glbUrl).toBe(AVATAR_ASSET.glbUrl);
    expect(stage.latest?.hairTint).toBe(AVATAR_ASSET.hairTint);
  });

  it('with ?studio a local model can be loaded and reset', async () => {
    window.history.replaceState({}, '', '/?studio=1');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:local-model') });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const { user } = await started();
    expect(screen.getByRole('button', { name: 'Load .GLB' })).toBeInTheDocument();

    const picker = screen.getByLabelText('Load a rigged GLB character from this computer');
    await user.upload(picker, new File(['glb'], 'my-avatar.glb', { type: 'model/gltf-binary' }));
    expect(stage.latest?.glbUrl).toBe('blob:local-model');
    // A model from the visitor keeps its own hair colour.
    expect(stage.latest?.hairTint).toBeNull();

    await user.click(screen.getByText('Reset (my-avatar.glb)'));
    expect(stage.latest?.glbUrl).toBe(AVATAR_ASSET.glbUrl);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:local-model');
  });
});
