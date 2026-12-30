/**
 * Checks this page runs itself, in the visitor's browser, every time it is opened.
 * Nothing here is a stored claim: each value is read from a live response or from the
 * browser at that moment.
 */
export type HeaderStatus = 'match' | 'different' | 'missing';

export interface HeaderResult {
  name: string;
  expected: string;
  /** What the server actually sent; null when the header was absent. */
  actual: string | null;
  status: HeaderStatus;
}

/** Compares the headers a response carried with the ones the repository says it must carry. */
export function compareHeaders(
  expected: Record<string, string>,
  read: (name: string) => string | null,
): HeaderResult[] {
  return Object.entries(expected).map(([name, value]) => {
    const actual = read(name);
    const status: HeaderStatus = actual === null ? 'missing' : actual.trim() === value ? 'match' : 'different';
    return { name, expected: value, actual, status };
  });
}

export interface StorageReport {
  localStorageKeys: number | null;
  sessionStorageKeys: number | null;
  /** Cookies a page script can read. The owner session cookie is HttpOnly, so it is not among them. */
  scriptReadableCookies: number | null;
}

function safely(read: () => number): number | null {
  try {
    return read();
  } catch {
    // Some browsers block storage access (private mode, strict settings). "Unknown" is honest.
    return null;
  }
}

export function readStorageReport(
  target: Pick<Window, 'localStorage' | 'sessionStorage'> & { document: Pick<Document, 'cookie'> } = window,
): StorageReport {
  return {
    // eslint-disable-next-line no-restricted-properties -- reading the count to prove it is zero
    localStorageKeys: safely(() => target.localStorage.length),
    // eslint-disable-next-line no-restricted-properties -- reading the count to prove it is zero
    sessionStorageKeys: safely(() => target.sessionStorage.length),
    scriptReadableCookies: safely(
      () => target.document.cookie.split(';').filter((part) => part.trim() !== '').length,
    ),
  };
}
