import type { PendingConfirm } from '@/features/admin/ConfirmDialog';

/** What a dashboard tab can ask the page to do for it. */
export interface OwnerActions {
  /**
   * Runs one owner request, reloads the site data and shows `done` as the success message.
   * A failure is shown as an error message. Resolves to true only when the request worked.
   */
  run: (request: () => Promise<void>, done: string) => Promise<boolean>;
  /** Asks the owner to confirm before something that cannot be undone. */
  confirm: (pending: PendingConfirm) => void;
}

/** One entry per non-empty line. */
export function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/** One entry per comma-separated value, empty ones dropped. */
export function splitCommas(text: string): string[] {
  return text
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}
