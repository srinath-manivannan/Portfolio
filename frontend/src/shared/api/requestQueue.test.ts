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
});
