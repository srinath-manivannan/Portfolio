/**
 * Query analysis: language, budget, category, brand and entity rules.
 *
 * TypeScript port of `backend/src/app/core/vector_engine.py` (the part above the vectors).
 * The two must behave the same; `demoParity.test.ts` checks this file against answers
 * produced by the Python code. Change the Python first, regenerate, then change this.
 */
import { DEMO_DATA } from './demoData';
import { withThousands } from './pyNumbers';

const { lexicon } = DEMO_DATA;

const ALIASES = new Map(Object.entries(lexicon.aliases));
const BRANDS = new Set(lexicon.brands);
const CATEGORIES = new Set(lexicon.categories);
const TANGLISH_MARKERS = new Set(lexicon.tanglishMarkers);
const STOPWORDS = new Set(lexicon.stopwords);
const LOWER_BOUND_WORDS = new Set(lexicon.lowerBoundWords);

/** Letters, digits and underscore of any script, plus the whole Tamil block. */
export const TOKEN_PATTERN = '[\\p{L}\\p{N}_\\u0B80-\\u0BFF]+';
const tokenRe = (): RegExp => new RegExp(TOKEN_PATTERN, 'gu');
const TAMIL_RE = /[\u0B80-\u0BFF]/;

const DIGIT_COMMA_RE = /(\d),(?=\d)/g;
const RANGE_RE = /\b(\d+(?:\.\d+)?)\s*(k)?\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(k)?\b/;
const LAKH_RE = /\b(\d+(?:\.\d+)?)\s*100000\b/;
const K_RE = /\b(\d+(?:\.\d+)?)\s*k\b/;
const THOUSAND_WORD_RE = /\b(\d+(?:\.\d+)?)\s+1000\b/;
const PLAIN_NUMBER_RE = /\b(\d{4,7})\b/;
const WORD_RE = /[a-z]+/g;

export interface EntitySpan {
  label: string;
  value: string;
  normalized: string;
}

export interface QueryAnalysis {
  original: string;
  normalized: string;
  language: 'ta' | 'tanglish' | 'en';
  tokens: string[];
  maxBudget: number | null;
  minBudget: number | null;
  category: string | null;
  brands: string[];
  entities: EntitySpan[];
}

export function tokenize(text: string): string[] {
  return text.match(tokenRe()) ?? [];
}

export function applyAlias(token: string): string {
  return ALIASES.get(token) ?? token;
}

/** `ta` for Tamil script, `tanglish` for Tamil typed in Latin letters, otherwise `en`. */
export function detectLanguage(text: string): QueryAnalysis['language'] {
  if (TAMIL_RE.test(text)) return 'ta';
  for (const word of tokenize(text)) {
    if (TANGLISH_MARKERS.has(word.toLowerCase())) return 'tanglish';
  }
  return 'en';
}

/**
 * The query as the budget rules read it: lower case, aliases applied word by word,
 * punctuation kept (so "15k-30k" and "1.5k" survive), digit-group commas removed.
 */
function budgetText(cleanedQuery: string): string {
  return cleanedQuery
    .replace(tokenRe(), (token) => applyAlias(token.toLowerCase()))
    .replace(DIGIT_COMMA_RE, '$1');
}

/** Reads an INR budget from the query. Returns [upper bound, lower bound]. */
export function parseBudget(cleanedQuery: string): [number | null, number | null] {
  const text = budgetText(cleanedQuery);

  const range = RANGE_RE.exec(text);
  if (range) {
    const firstK = Boolean(range[2]);
    const secondK = Boolean(range[4]);
    // "15-25k" means 15k to 25k.
    const low = Number(range[1]) * (firstK || secondK ? 1000 : 1);
    const high = Number(range[3]) * (secondK ? 1000 : 1);
    if (low >= 500 && high >= 500) {
      return [Math.trunc(Math.max(low, high)), Math.trunc(Math.min(low, high))];
    }
  }

  let value: number | null = null;
  const lakh = LAKH_RE.exec(text);
  const k = K_RE.exec(text);
  const thousand = THOUSAND_WORD_RE.exec(text);
  const plain = PLAIN_NUMBER_RE.exec(text);
  if (lakh) value = Math.trunc(Number(lakh[1]) * 100000);
  else if (k) value = Math.trunc(Number(k[1]) * 1000);
  else if (thousand) value = Math.trunc(Number(thousand[1]) * 1000);
  else if (plain) value = Number(plain[1]);

  if (value === null || value < 500) return [null, null];

  const words = new Set(text.match(WORD_RE) ?? []);
  const isLowerBound =
    [...LOWER_BOUND_WORDS].some((word) => words.has(word)) || text.includes('more than');
  return isLowerBound ? [null, value] : [value, null];
}

export function analyzeQuery(query: string): QueryAnalysis {
  const language = detectLanguage(query);
  // Drop the rupee sign and the commas inside numbers ("₹35,000", "1,20,000").
  const cleanedQuery = query.replace(/₹/g, ' ').replace(DIGIT_COMMA_RE, '$1');
  const mappedTokens = tokenize(cleanedQuery).map((token) => applyAlias(token.toLowerCase()));
  const normalized = mappedTokens.join(' ');
  const [maxBudget, minBudget] = parseBudget(cleanedQuery);

  const entities: EntitySpan[] = [];
  if (maxBudget !== null) {
    entities.push({ label: 'BUDGET_MAX', value: `₹${withThousands(maxBudget)}`, normalized: String(maxBudget) });
  }
  if (minBudget !== null) {
    entities.push({ label: 'BUDGET_MIN', value: `₹${withThousands(minBudget)}`, normalized: String(minBudget) });
  }

  let category: string | null = null;
  for (const token of mappedTokens) {
    if (CATEGORIES.has(token) && category === null) {
      category = token;
      entities.push({ label: 'CATEGORY', value: token, normalized: token });
    }
  }

  const brands: string[] = [];
  for (const token of mappedTokens) {
    if (BRANDS.has(token) && !brands.includes(token)) {
      brands.push(token);
      entities.push({ label: 'BRAND', value: titleCase(token), normalized: token });
    }
  }

  // `specs` is exported in sorted order, the order the Python loop uses.
  for (const spec of lexicon.specs) {
    if (normalized.includes(spec)) {
      entities.push({ label: 'FEATURE', value: spec.toUpperCase(), normalized: spec });
    }
  }

  if (mappedTokens.includes('budget') && maxBudget === null) {
    entities.push({ label: 'INTENT', value: 'value-focused', normalized: 'budget' });
  }

  return {
    original: query,
    normalized,
    language,
    tokens: mappedTokens.filter((token) => !STOPWORDS.has(token)),
    maxBudget,
    minBudget,
    category,
    brands,
    entities,
  };
}

/** Python's `str.title()` for the brand words used here (ASCII letters and digits). */
function titleCase(word: string): string {
  return word.replace(/[a-z]+/gi, (run) => run.charAt(0).toUpperCase() + run.slice(1).toLowerCase());
}
