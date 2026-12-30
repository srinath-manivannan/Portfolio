/**
 * Search over the sample catalogue and the portfolio.
 * TypeScript port of `backend/src/app/features/search/` (repository and service).
 */
import type { SearchResponse, SearchResultItem } from '@/features/search/search.types';
import { DEMO_DATA, type CatalogItem } from './demoData';
import { HybridIndex } from './hybridIndex';
import { PORTFOLIO_DATA } from './portfolioData';
import { msSince, pyRound } from './pyNumbers';
import { analyzeQuery } from './textAnalysis';

type Scope = SearchResponse['scope'];
type PortfolioDoc = Omit<SearchResultItem, 'score' | 'bm25Score' | 'vectorScore'>;

interface SearchIndexes {
  catalogById: Map<string, CatalogItem>;
  catalogIndex: HybridIndex;
  portfolioDocs: Map<string, PortfolioDoc>;
  portfolioIndex: HybridIndex;
}

let indexes: SearchIndexes | null = null;

/** Built on first use, then kept: indexing 24 products and 10 portfolio records. */
function getIndexes(): SearchIndexes {
  if (indexes) return indexes;

  const catalog = DEMO_DATA.catalog;
  const catalogIndex = new HybridIndex(
    catalog.map((item) => item.id),
    catalog.map(
      (item) => `${item.name} ${item.brand} ${item.category} ${item.tags.join(' ')} ${item.priceInr}`,
    ),
  );

  const portfolioDocs = new Map<string, PortfolioDoc>();
  const ids: string[] = [];
  const texts: string[] = [];
  for (const project of PORTFOLIO_DATA.projects) {
    const id = `proj:${project.id}`;
    portfolioDocs.set(id, {
      id: project.id,
      kind: 'project',
      title: project.title,
      subtitle: project.org,
      summary: project.tagline,
      route: project.labRoute,
      tags: project.stack,
    });
    ids.push(id);
    texts.push(
      `${project.title} ${project.org} ${project.tagline} ${project.impact.join(' ')} ${project.stack.join(' ')}`,
    );
  }
  for (const exp of PORTFOLIO_DATA.experiences) {
    const id = `exp:${exp.id}`;
    portfolioDocs.set(id, {
      id: exp.id,
      kind: 'experience',
      title: `${exp.role} — ${exp.company}`,
      subtitle: exp.period,
      summary: exp.summary,
      route: '/experience',
      tags: exp.stack,
    });
    ids.push(id);
    texts.push(
      `${exp.role} ${exp.company} ${exp.summary} ${exp.bullets.join(' ')} ${exp.stack.join(' ')}`,
    );
  }

  indexes = {
    catalogById: new Map(catalog.map((item) => [item.id, item])),
    catalogIndex,
    portfolioDocs,
    portfolioIndex: new HybridIndex(ids, texts),
  };
  return indexes;
}

/** Python's `str.title()` for a category word such as "phone" or "smartwatch". */
function titleWord(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function runSearch(query: string, scope: Scope, limit = 8): SearchResponse {
  const { catalogById, catalogIndex, portfolioDocs, portfolioIndex } = getIndexes();

  const started = performance.now();
  const analysis = analyzeQuery(query);
  const parseMs = msSince(started);

  const rankStarted = performance.now();
  const results: SearchResultItem[] = [];
  let filteredOutByBudget = 0;
  const minRelevance = DEMO_DATA.search.minRelevance;
  const hasFilter =
    analysis.maxBudget !== null ||
    analysis.minBudget !== null ||
    analysis.category !== null ||
    analysis.brands.length > 0;

  if (scope === 'catalog' || scope === 'all') {
    for (const [docId, hybrid, bm25, vector] of catalogIndex.scoreAll(analysis.normalized, analysis.tokens)) {
      const item = catalogById.get(docId);
      if (!item) continue;
      if (analysis.maxBudget !== null && item.priceInr > analysis.maxBudget) {
        filteredOutByBudget += 1;
        continue;
      }
      if (analysis.minBudget !== null && item.priceInr < analysis.minBudget) {
        filteredOutByBudget += 1;
        continue;
      }
      if (analysis.category && item.category !== analysis.category) continue;
      // A brand word matches the brand itself or a product-line tag: "iphone" and "macbook"
      // are Apple products, "pixel" is Google, "xiaomi" makes Redmi.
      const brand = item.brand.toLowerCase();
      if (
        analysis.brands.length &&
        !analysis.brands.some((wanted) => wanted === brand || item.tags.includes(wanted))
      ) {
        continue;
      }
      // Scores below the floor are noise. A product that passed an explicit filter stays.
      if (hybrid < minRelevance && !hasFilter) continue;
      const boost = item.rating >= 4.5 ? 0.08 : 0;
      results.push({
        id: item.id,
        kind: 'product',
        title: item.name,
        subtitle: `${item.brand} · ${titleWord(item.category)}`,
        priceInr: item.priceInr,
        rating: item.rating,
        tags: item.tags.slice(0, 5),
        route: '/labs/search',
        score: pyRound(Math.min(1, hybrid + boost), 4),
        bm25Score: bm25,
        vectorScore: vector,
      });
    }
  }

  if (scope === 'portfolio' || scope === 'all') {
    for (const [docId, hybrid, bm25, vector] of portfolioIndex.scoreAll(analysis.normalized, analysis.tokens)) {
      if (hybrid < minRelevance) continue;
      const doc = portfolioDocs.get(docId);
      if (!doc) continue;
      results.push({ ...doc, score: hybrid, bm25Score: bm25, vectorScore: vector });
    }
  }

  // Highest score first, then highest rating; equal items keep their order (stable sort).
  results.sort((a, b) => b.score - a.score || (b.rating ?? 0) - (a.rating ?? 0));
  const rankMs = msSince(rankStarted);

  return {
    query,
    scope,
    analysis: {
      language: analysis.language,
      normalizedQuery: analysis.normalized,
      maxBudgetInr: analysis.maxBudget,
      minBudgetInr: analysis.minBudget,
      category: analysis.category,
      brands: analysis.brands,
      entities: analysis.entities,
      filteredOutByBudget,
    },
    // Measured in this browser, on this request. Nothing is rounded up or added.
    pipelineTimings: [
      { stage: 'Language detect and entity parse (rules)', ms: parseMs },
      { stage: 'BM25 + vector rank, budget filter', ms: rankMs },
    ],
    totalMs: msSince(started),
    totalMatches: results.length,
    results: results.slice(0, limit),
  };
}
