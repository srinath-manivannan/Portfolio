/**
 * Every figure quoted on this site, with its baseline and test size where one exists.
 * Source of truth: Srinath's resume. Nothing here is measured by the demos on this site.
 */

export interface PassRate {
  passed: number;
  total: number;
}

export interface MetricRecord {
  id: string;
  measure: string;
  result: string;
  baseline: string | null;
  /** Present only for pass-rate figures with a known test size. */
  after?: PassRate;
  before?: PassRate;
  meaning: string;
}

export interface MetricSystem {
  id: string;
  system: string;
  where: string;
  stack: string;
  labRoute: string | null;
  records: MetricRecord[];
}

export const METRIC_SYSTEMS: MetricSystem[] = [
  {
    id: 'search',
    system: 'AI Product Search',
    where: 'Poorvika Mobiles',
    stack: 'Cloudflare Workers · Clef LLM · GLiNER · Typesense',
    labRoute: '/labs/search',
    records: [
      {
        id: 'search-median',
        measure: 'Median response time',
        result: '~420 ms',
        baseline: null,
        meaning: 'Half of the searches finish faster than this, for English, Tamil and Tanglish queries.',
      },
      {
        id: 'search-budget',
        measure: 'Budget-query accuracy',
        result: '97.5% (39 of 40)',
        baseline: '52.5% (21 of 40)',
        after: { passed: 39, total: 40 },
        before: { passed: 21, total: 40 },
        meaning: 'Test queries that carry a price limit and were handled correctly.',
      },
      {
        id: 'search-regression',
        measure: 'Release regression suite',
        result: '992 cases',
        baseline: null,
        meaning: 'Test cases that run before a release goes out.',
      },
    ],
  },
  {
    id: 'voice',
    system: 'Real-Time Voice Shopping Agent',
    where: 'Poorvika Mobiles',
    stack: 'FastAPI · Gemini Live API · WebSockets',
    labRoute: '/labs/voice',
    records: [
      {
        id: 'voice-barge',
        measure: 'Barge-in',
        result: 'Under 300 ms',
        baseline: null,
        meaning: 'Time for the agent to stop talking when the caller interrupts.',
      },
      {
        id: 'voice-first-audio',
        measure: 'First audio',
        result: '~500 ms',
        baseline: null,
        meaning: 'Time until the first sound of the agent’s reply.',
      },
      {
        id: 'voice-cost',
        measure: 'AI cost per call minute',
        result: '~55% lower',
        baseline: 'Earlier setup',
        meaning: 'AI model cost for one minute of a call, against the earlier setup.',
      },
      {
        id: 'voice-tests',
        measure: 'Automated tests',
        result: '~900',
        baseline: null,
        meaning: 'Automated tests that cover the voice agent.',
      },
    ],
  },
  {
    id: 'classifier',
    system: 'AI Ticket Classifier',
    where: 'Poorvika Mobiles',
    stack: 'Python · FastAPI · rules first, LLM second',
    labRoute: '/labs/extract',
    records: [
      {
        id: 'classifier-accuracy',
        measure: 'Classification accuracy',
        result: '95% (38 of 40)',
        baseline: '62.5% (25 of 40)',
        after: { passed: 38, total: 40 },
        before: { passed: 25, total: 40 },
        meaning: 'Test issues that were given the right category.',
      },
      {
        id: 'classifier-calls',
        measure: 'LLM calls',
        result: '25–42% fewer',
        baseline: 'Sending every ticket to the LLM',
        meaning: 'Clear tickets are routed by rules first, so fewer tickets need the AI model.',
      },
    ],
  },
  {
    id: 'uddlo',
    system: 'Uddlo — US Trucking TMS',
    where: 'Engineering partner, Haulxp Inc.',
    stack: 'TypeScript · React · Express · MongoDB · AWS',
    labRoute: null,
    records: [
      {
        id: 'uddlo-lifecycle',
        measure: 'Load lifecycle',
        result: '15+ statuses',
        baseline: null,
        meaning: 'Steps a load moves through, from dispatch to delivery and driver settlement.',
      },
      {
        id: 'uddlo-roles',
        measure: 'Access control',
        result: '5 roles',
        baseline: null,
        meaning: 'Role-based access with JWT sign-in and two-factor authentication.',
      },
    ],
  },
];
