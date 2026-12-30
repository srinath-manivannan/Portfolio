// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SingleRequestQueue } from '../../src/shared/api/requestQueue';

describe('SingleRequestQueue failed reads', () => {
  it('a failed read with a dedup key leaves no unhandled rejection behind', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown): void => {
      unhandled.push(reason);
    };
    process.on('unhandledRejection', onUnhandled);
    try {
      const queue = new SingleRequestQueue();
      const failing = queue.enqueue(
        async () => {
          throw new Error('Request failed with status code 429');
        },
        { dedupKey: 'GET:/portfolio/profile' },
      );
      await expect(failing).rejects.toThrow('429');
      // Node reports an unhandled rejection only after the current tasks have finished.
      await new Promise((resolve) => setTimeout(resolve, 25));
      expect(unhandled).toEqual([]);

      // The key is free again, so the next read with the same key really runs.
      const retry = await queue.enqueue(async () => 'ok', { dedupKey: 'GET:/portfolio/profile' });
      expect(retry).toBe('ok');
      expect(queue.getSnapshot().active).toBe(0);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });
});
