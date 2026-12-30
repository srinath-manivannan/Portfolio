import { useCallback, useEffect, useState } from 'react';
import expectedHeaders from '../../../security-headers.json';
import { compareHeaders, type HeaderResult } from './liveChecks';

/** The header names the repository says every page must carry, in file order. */
export const EXPECTED_HEADER_NAMES: readonly string[] = Object.keys(expectedHeaders);

export type LiveState =
  | { phase: 'checking' }
  | { phase: 'done'; results: HeaderResult[]; checkedAt: Date }
  | { phase: 'failed' };

/**
 * Asks the server for this page again and reads the security headers it really sent.
 * The expected values come from security-headers.json, the same file the servers use.
 */
export function useLivePageHeaders(): { state: LiveState; recheck: () => void } {
  const [state, setState] = useState<LiveState>({ phase: 'checking' });
  const [round, setRound] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ phase: 'checking' });
    fetch(`${window.location.origin}/`, { method: 'HEAD', cache: 'no-store', signal: controller.signal })
      .then((response) => {
        setState({
          phase: 'done',
          results: compareHeaders(expectedHeaders, (name) => response.headers.get(name)),
          checkedAt: new Date(),
        });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ phase: 'failed' });
      });
    return () => controller.abort();
  }, [round]);

  const recheck = useCallback(() => setRound((n) => n + 1), []);
  return { state, recheck };
}
