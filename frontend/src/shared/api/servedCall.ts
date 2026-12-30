import { ensureBackendChecked, isStaticDemoMode } from '@/shared/api/httpClient';
import type { ServedBy } from '@/shared/honesty/runMode';

export type Served<T> = T & { servedBy: ServedBy };

/**
 * Runs a demo request against the FastAPI backend and falls back to the
 * in-browser engine, tagging the result with who actually served it so the UI
 * can label it honestly.
 *
 * `viaApi` returns `null` when the server reply does not have the expected shape.
 */
export async function servedCall<T extends object>(
  viaApi: () => Promise<T | null>,
  viaBrowser: () => T,
): Promise<Served<T>> {
  if (isStaticDemoMode() || !(await ensureBackendChecked())) {
    return { ...viaBrowser(), servedBy: 'browser' };
  }
  try {
    const data = await viaApi();
    if (data === null) {
      return { ...viaBrowser(), servedBy: 'browser' };
    }
    return { ...data, servedBy: 'api' };
  } catch {
    return { ...viaBrowser(), servedBy: 'browser' };
  }
}
