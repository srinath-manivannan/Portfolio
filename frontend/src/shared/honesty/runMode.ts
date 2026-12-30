/**
 * Honest run-mode model for every interactive demo on this site.
 *
 * A visitor must always be able to tell which of three things produced a result:
 *  - a real AI model called by the server,
 *  - the server's own search / rule engine (no AI model),
 *  - a copy of that engine running inside the visitor's browser.
 */

export type ServedBy = 'api' | 'browser';

export type RunMode = 'live-ai' | 'live-api' | 'in-browser';

export interface RunModeInfo {
  mode: RunMode;
  label: string;
  detail: string;
}

export const RUN_MODE_INFO: Record<RunMode, RunModeInfo> = {
  'live-ai': {
    mode: 'live-ai',
    label: 'Live AI',
    detail: 'A real AI model answered this through my FastAPI server.',
  },
  'live-api': {
    mode: 'live-api',
    label: 'Live API · no AI model',
    detail:
      'My FastAPI server computed this with its own search and rule engine. No AI model was called.',
  },
  'in-browser': {
    mode: 'in-browser',
    label: 'Runs in your browser',
    detail:
      'The server was not reached, so a copy of the search and rule engine ran inside your browser. No AI model was called.',
  },
};

export const RUN_MODE_ORDER: RunMode[] = ['live-ai', 'live-api', 'in-browser'];

/** True only when the server reports that a real model produced the text. */
export function isLiveModelGeneration(generationMode?: string | null): boolean {
  return typeof generationMode === 'string' && generationMode.startsWith('live-');
}

export function resolveRunMode(
  servedBy: ServedBy | undefined,
  generationMode?: string | null,
): RunModeInfo {
  if (servedBy === 'api') {
    return isLiveModelGeneration(generationMode)
      ? RUN_MODE_INFO['live-ai']
      : RUN_MODE_INFO['live-api'];
  }
  return RUN_MODE_INFO['in-browser'];
}
