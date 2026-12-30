import raw from './demoData.generated.json';

/**
 * Typed view of demoData.generated.json: word lists, sample catalogue, RAG chunks, extraction
 * rules, sample documents and warehouse racks. The file is written by
 * tools/demo_data/export_demo_data.py from the backend's Python data, so the browser engines
 * and the API work on the same data. Do not edit the JSON by hand.
 */
export interface CatalogItem {
  id: string;
  name: string;
  brand: string;
  category: string;
  priceInr: number;
  rating: number;
  tags: string[];
}

export interface RagChunkRecord {
  id: string;
  source: string;
  section: string;
  text: string;
}

export interface TicketRule {
  category: string;
  priority: string;
  team: string;
  sla: string;
  keywords: string[];
}

export interface RackRecord {
  id: string;
  zone: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  levels: number;
  maxVolumeL: number;
  usedVolumeL: number;
  maxWeightKg: number;
  usedWeightKg: number;
  skuSample: string;
}

interface DemoData {
  lexicon: {
    vectorDim: number;
    aliases: Record<string, string>;
    brands: string[];
    categories: string[];
    specs: string[];
    tanglishMarkers: string[];
    stopwords: string[];
    lowerBoundWords: string[];
  };
  catalog: CatalogItem[];
  ragChunks: RagChunkRecord[];
  rag: { minRelevance: number; notFoundAnswer: string };
  search: { minRelevance: number };
  extract: {
    fieldPatterns: Array<{ key: string; label: string; pattern: string }>;
    ticketRules: TicketRule[];
    ambiguityMarkers: string[];
    tier1: string;
    tier2: string;
    benchmarkNote: string;
    samples: {
      documents: Array<{ id: string; title: string; docType: string; content: string }>;
      tickets: Array<{ id: string; label: string; text: string }>;
      tmsStatuses: string[];
    };
  };
  warehouse: {
    facility: string;
    dimensionsM: { length: number; width: number; height: number };
    racks: RackRecord[];
  };
  voice: {
    searchWords: string[];
    warehouseWords: string[];
    tmsWords: string[];
    productionFigures: { targetTtfaMs: number; bargeInTargetMs: number; costSavingsPercent: number };
  };
}

export const DEMO_DATA = raw as DemoData;
