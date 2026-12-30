import { describe, expect, it } from 'vitest';
import { SingleRequestQueue } from '@/shared/api/requestQueue';

describe('SingleRequestQueue (Rules 65–68)', () => {
  it('enforces strictly one active request at a time and releases slot on completion', async () => {
    const queue = new SingleRequestQueue();
    let concurrent = 0;
    let maxConcurrent = 0;

    const task = (delayMs: number, val: string) =>
      queue.enqueue(async () => {
        concurrent += 1;
        maxConcurrent = Math.max(maxConcurrent, concurrent);
        await new Promise((r) => setTimeout(r, delayMs));
        concurrent -= 1;
        return val;
      });

    const results = await Promise.all([task(20, 'a'), task(15, 'b'), task(10, 'c')]);
    expect(results).toEqual(['a', 'b', 'c']);
    expect(maxConcurrent).toBe(1);
    expect(queue.getSnapshot().active).toBe(0);
    expect(queue.getSnapshot().completed).toBe(3);
  });

  it('deduplicates identical concurrent read keys', async () => {
    const queue = new SingleRequestQueue();
    let calls = 0;
    const fn = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 20));
      return 'ok';
    };

    const [a, b] = await Promise.all([
      queue.enqueue(fn, { dedupKey: 'GET:/profile' }),
      queue.enqueue(fn, { dedupKey: 'GET:/profile' }),
    ]);

    expect(a).toBe('ok');
    expect(b).toBe('ok');
    expect(calls).toBe(1);
    expect(queue.getSnapshot().deduped).toBe(1);
  });

  it('releases slot cleanly even when a task throws', async () => {
    const queue = new SingleRequestQueue();
    await expect(
      queue.enqueue(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    const recovered = await queue.enqueue(async () => 'recovered');
    expect(recovered).toBe('recovered');
    expect(queue.getSnapshot().active).toBe(0);
  });

  it('a newer request in the same group cancels the one still running', async () => {
    const queue = new SingleRequestQueue();
    let firstSignal: AbortSignal | null = null;
    const first = queue.enqueue(
      async (signal) => {
        firstSignal = signal;
        await new Promise((r) => setTimeout(r, 20));
        return 'old';
      },
      { cancelGroup: 'search' },
    );
    await new Promise((r) => setTimeout(r, 2));
    const second = queue.enqueue(async () => 'new', { cancelGroup: 'search' });

    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    await expect(second).resolves.toBe('new');
    expect((firstSignal as AbortSignal | null)?.aborted).toBe(true);
    expect(queue.getSnapshot()).toMatchObject({ cancelled: 1, completed: 1, active: 0, queued: 0 });
  });

  it('a request that was replaced while still waiting never runs', async () => {
    const queue = new SingleRequestQueue();
    let ran = 0;
    const blocker = queue.enqueue(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return 'blocker';
    });
    const waiting = queue.enqueue(async () => (ran += 1), { cancelGroup: 'voice' });
    const latest = queue.enqueue(async () => 'latest', { cancelGroup: 'voice' });

    await expect(waiting).rejects.toMatchObject({ name: 'AbortError' });
    await expect(latest).resolves.toBe('latest');
    await blocker;
    expect(ran).toBe(0);
  });

  it('does not count a cancel when the earlier request had already finished', async () => {
    const queue = new SingleRequestQueue();
    for (const value of ['a', 'b', 'c']) {
      await expect(queue.enqueue(async () => value, { cancelGroup: 'search' })).resolves.toBe(value);
    }
    await expect(
      queue.enqueue(async () => {
        throw new Error('boom');
      }, { cancelGroup: 'search' }),
    ).rejects.toThrow('boom');
    await queue.enqueue(async () => 'after a failure', { cancelGroup: 'search' });
    expect(queue.getSnapshot().cancelled).toBe(0);
    expect(queue.getSnapshot().completed).toBe(4);
  });

  it('tells a subscriber the counters at once and on every change, until it leaves', async () => {
    const queue = new SingleRequestQueue();
    const seen: number[] = [];
    const leave = queue.subscribe((snapshot) => seen.push(snapshot.completed));
    expect(seen).toEqual([0]);
    await queue.enqueue(async () => 'x');
    expect(seen[seen.length - 1]).toBe(1);
    leave();
    const count = seen.length;
    await queue.enqueue(async () => 'y');
    expect(seen).toHaveLength(count);
  });

  it('measures how long the last request took', async () => {
    const queue = new SingleRequestQueue();
    await queue.enqueue(async () => {
      await new Promise((r) => setTimeout(r, 12));
    });
    expect(queue.getSnapshot().lastLatencyMs).toBeGreaterThanOrEqual(10);
    expect(queue.getSnapshot().lastLatencyMs).toBeLessThan(500);
  });
});
