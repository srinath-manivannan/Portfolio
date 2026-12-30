/**
 * The engines the site runs in the browser when no backend answers.
 *
 * They are TypeScript ports of the backend's Python engines (see `src/shared/demo/`), work on
 * the same data (exported from the backend) and are checked against the backend's answers in
 * `src/shared/demo/demoParity.test.ts`. This file only gives them the names the feature
 * services import.
 */
export { runSearch as fallbackSearch } from '@/shared/demo/searchEngine';
export { runRag as fallbackRag } from '@/shared/demo/ragEngine';
export { runVoiceTurn as fallbackVoiceTurn } from '@/shared/demo/voiceEngine';
export {
  getExtractSamples as fallbackExtractSamples,
  runClassifyTicket as fallbackClassifyTicket,
  runExtractDocument as fallbackExtractDoc,
} from '@/shared/demo/extractEngine';
export {
  getWarehouseLayout as fallbackWarehouseLayout,
  runFitCheck as fallbackFitCheck,
} from '@/shared/demo/warehouseEngine';

import { getExtractSamples } from '@/shared/demo/extractEngine';
import { getWarehouseLayout } from '@/shared/demo/warehouseEngine';

/** Warehouse layout and sample documents: the first thing the labs show, before any request. */
export const FALLBACK_WAREHOUSE = getWarehouseLayout();
export const FALLBACK_SAMPLES = getExtractSamples();
