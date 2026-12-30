/**
 * Freight document field extraction and the first tier of a two-tier ticket classifier.
 * TypeScript port of `backend/src/app/features/extract/service.py`.
 *
 * Both are rule engines (regular expressions and keyword lists). The classifier decides
 * whether a ticket can be routed by rules alone (tier 1) or needs the LLM (tier 2). No LLM
 * is ever called here: for tier 2 the result says so and shows the rule engine's best guess.
 */
import type {
  DocumentExtractResponse,
  ExtractSamples,
  TicketClassifyResponse,
} from '@/features/extract/extract.types';
import { DEMO_DATA, type TicketRule } from './demoData';
import { msSince } from './pyNumbers';
import { detectLanguage } from './textAnalysis';

const { extract } = DEMO_DATA;

// The patterns are written for Python with `re.IGNORECASE | re.ASCII`. Without the `u` flag
// JavaScript reads them the same way, except `\s`, which also matches non-ASCII spaces here;
// it is spelled out so both sides accept the same characters.
const ASCII_SPACE = '[ \\t\\n\\r\\f\\v]';
const FIELD_PATTERNS = extract.fieldPatterns.map((field) => ({
  key: field.key,
  label: field.label,
  regex: new RegExp(field.pattern.replace(/\\s/g, ASCII_SPACE), 'i'),
}));

type DocType = 'auto' | 'rate_confirmation' | 'bill_of_lading' | 'invoice';

export function getExtractSamples(): ExtractSamples {
  return extract.samples;
}

const PY_SPACE = '[\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]';
const PY_STRIP_RE = new RegExp(`^${PY_SPACE}+|${PY_SPACE}+$`, 'g');

/** Python's `str.strip()`: trims exactly the characters for which `str.isspace()` is true. */
function pyStrip(value: string): string {
  return value.replace(PY_STRIP_RE, '');
}

export function runExtractDocument(text: string, docType: DocType = 'auto'): DocumentExtractResponse {
  const started = performance.now();
  let detected: string = docType;
  if (detected === 'auto') {
    const low = text.toLowerCase();
    if (low.includes('bill of lading') || low.includes('bol')) detected = 'bill_of_lading';
    else if (low.includes('invoice')) detected = 'invoice';
    else detected = 'rate_confirmation';
  }

  const fields: DocumentExtractResponse['fields'] = [];
  const structured: Record<string, string | null> = {};
  for (const { key, label, regex } of FIELD_PATTERNS) {
    const match = regex.exec(text);
    if (match?.[1] !== undefined) {
      const value = pyStrip(match[1]);
      structured[key] = value;
      fields.push({ key, label, value });
    } else {
      structured[key] = null;
    }
  }

  const statuses = extract.samples.tmsStatuses;
  const activeStatus =
    detected === 'invoice' ? 'Invoiced' : detected === 'bill_of_lading' ? 'Loaded' : 'Pending Dispatch';
  const activeIndex = statuses.indexOf(activeStatus);

  return {
    docType: detected,
    extractedCount: fields.length,
    totalSchemaFields: FIELD_PATTERNS.length,
    fields,
    structured,
    tmsWorkflow: { activeStatus, activeIndex: activeIndex >= 0 ? activeIndex : 0, statuses },
    latencyMs: msSince(started),
  };
}

export function runClassifyTicket(text: string): TicketClassifyResponse {
  const started = performance.now();
  const low = text.toLowerCase();

  const scored: Array<{ rule: TicketRule; hits: string[] }> = [];
  for (const rule of extract.ticketRules) {
    const hits = rule.keywords.filter((keyword) => low.includes(keyword));
    if (hits.length) scored.push({ rule, hits });
  }
  // Most matched keywords first; the order of the rules breaks ties (stable sort).
  scored.sort((a, b) => b.hits.length - a.hits.length);

  const [best, runnerUp] = scored;
  const clearWinner = best !== undefined && (runnerUp === undefined || best.hits.length > runnerUp.hits.length);
  const hasAmbiguityWord = extract.ambiguityMarkers.some((marker) => low.includes(marker));

  let needsLlm: boolean;
  let hits: string[] = [];
  let category = 'General Support';
  let priority = 'P2 - Medium';
  let assignedTeam = 'Customer Care';
  let slaTarget = '2 hours';
  let rationale: string;

  if (best) {
    ({ category, priority, team: assignedTeam, sla: slaTarget } = best.rule);
    hits = best.hits;
  }

  if (best && clearWinner && !hasAmbiguityWord) {
    needsLlm = false;
    rationale = `Clear keyword match (${hits.join(', ')}). Routed by rules; no LLM call needed.`;
  } else if (best) {
    needsLlm = true;
    const why = clearWinner ? 'the wording is uncertain' : 'more than one category matches equally';
    rationale =
      `Not clear enough for rules alone: ${why}. In production this ticket goes to the ` +
      "LLM. This demo does not call one; the values shown are the rule engine's best guess.";
  } else {
    needsLlm = true;
    rationale =
      'No rule matched. In production this ticket goes to the LLM. This demo does not ' +
      'call one; the values shown are the default queue.';
  }

  return {
    language: detectLanguage(text),
    category,
    priority,
    assignedTeam,
    slaTarget,
    tier: needsLlm ? extract.tier2 : extract.tier1,
    needsLlm,
    matchedSignals: hits,
    rationale,
    latencyMs: msSince(started),
    benchmarkNote: extract.benchmarkNote,
  };
}
