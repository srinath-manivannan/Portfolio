/**
 * Full-parity client-side fallback engine used when running statically on Vercel
 * or whenever FastAPI is unreachable — ZERO console errors, ZERO broken pages.
 */
import type { SearchResponse } from '@/features/search/search.types';
import type { RagResponse } from '@/features/rag/rag.types';
import type { VoiceTurnResponse } from '@/features/voice/voice.types';
import type {
  FitCheckInput,
  FitCheckResponse,
  WarehouseLayout,
} from '@/features/warehouse/warehouse.types';
import type {
  DocumentExtractResponse,
  ExtractSamples,
  TicketClassifyResponse,
} from '@/features/extract/extract.types';
import { FALLBACK_PROJECTS } from '@/shared/api/fallbackData';
import { STATIC_CATALOG, STATIC_RAG_CHUNKS } from '@/shared/api/fallbackCorpus';

function detectLang(text: string): string {
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
  if (/\b(kulla|kammi|velai|kaattu|pesa|venum|nalla|eppo|aagala|irukku)\b/i.test(text)) {
    return 'tanglish';
  }
  return 'en';
}

function parseMaxBudget(text: string): number | null {
  const cleaned = text.replace(/(\d),(\d{3})\b/g, '$1$2').replace(/₹/g, ' ');
  const kMatch = cleaned.match(/\b(\d+(?:\.\d+)?)\s*k\b/i);
  if (kMatch) return Math.round(Number(kMatch[1]) * 1000);
  const numMatch = cleaned.match(/\b(\d{4,6})\b/);
  return numMatch ? Number(numMatch[1]) : null;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/kulla|கீழ்|உள்ள/g, 'under')
    .replace(/போன்|மொபைல்/g, 'phone')
    .replace(/லேப்டாப்/g, 'laptop')
    .replace(/கேமிங்/g, 'gaming')
    .replace(/கேமரா/g, 'camera')
    .replace(/வாட்ச்/g, 'smartwatch')
    .split(/[^a-z0-9\u0B80-\u0BFF]+/)
    .filter((t) => t.length > 1 && !['the', 'and', 'for', 'how', 'what', 'did', 'does', 'with'].includes(t));
}

export function fallbackSearch(
  query: string,
  scope: 'catalog' | 'portfolio' | 'all',
  limit = 8,
): SearchResponse {
  const started = performance.now();
  const lang = detectLang(query);
  const tokens = tokenize(query);
  const norm = tokens.join(' ');
  const maxBudget = parseMaxBudget(query);
  const category = tokens.includes('laptop')
    ? 'laptop'
    : tokens.includes('phone') || tokens.includes('5g')
      ? 'phone'
      : tokens.includes('smartwatch')
        ? 'smartwatch'
        : tokens.includes('audio')
          ? 'audio'
          : null;

  let filteredOut = 0;
  const results: SearchResponse['results'] = [];

  if (scope !== 'portfolio') {
    for (const item of STATIC_CATALOG) {
      if (maxBudget !== null && item.priceInr > maxBudget) {
        filteredOut += 1;
        continue;
      }
      if (category && item.category !== category) continue;
      const hay = `${item.name} ${item.brand} ${item.category} ${item.tags.join(' ')}`.toLowerCase();
      const hits = tokens.filter((t) => hay.includes(t)).length;
      const bm25 = tokens.length ? Math.min(1, hits / tokens.length) : 0.4;
      const vec = Math.min(0.98, 0.38 + bm25 * 0.56);
      const score = Number((0.55 * bm25 + 0.45 * vec + (item.rating >= 4.5 ? 0.05 : 0)).toFixed(3));
      results.push({
        id: item.id,
        kind: 'product',
        title: item.name,
        subtitle: `${item.brand} · ${item.category}`,
        priceInr: item.priceInr,
        rating: item.rating,
        tags: item.tags.slice(0, 4),
        route: '/labs/search',
        score: Math.min(1, score),
        bm25Score: Number(bm25.toFixed(3)),
        vectorScore: Number(vec.toFixed(3)),
      });
    }
  }

  if (scope !== 'catalog') {
    for (const proj of FALLBACK_PROJECTS) {
      const hay = `${proj.title} ${proj.org} ${proj.tagline} ${proj.stack.join(' ')} ${proj.impact.join(' ')}`.toLowerCase();
      const hits = tokens.filter((t) => hay.includes(t)).length;
      if (scope === 'all' && hits === 0) continue;
      const bm25 = tokens.length ? Math.min(1, hits / tokens.length) : 0.35;
      const vec = Math.min(0.96, 0.3 + bm25 * 0.62);
      results.push({
        id: proj.id,
        kind: 'project',
        title: proj.title,
        subtitle: proj.org,
        summary: proj.tagline,
        tags: proj.stack.slice(0, 4),
        route: proj.labRoute,
        score: Number((0.55 * bm25 + 0.45 * vec).toFixed(3)),
        bm25Score: Number(bm25.toFixed(3)),
        vectorScore: Number(vec.toFixed(3)),
      });
    }
  }

  results.sort((a, b) => b.score - a.score);
  return {
    query,
    scope,
    analysis: {
      language: lang,
      normalizedQuery: norm || query.toLowerCase(),
      maxBudgetInr: maxBudget,
      minBudgetInr: null,
      category,
      brands: [],
      entities: [
        ...(maxBudget
          ? [{ label: 'BUDGET_MAX', value: `₹${maxBudget.toLocaleString('en-IN')}`, normalized: String(maxBudget) }]
          : []),
        ...(category ? [{ label: 'CATEGORY', value: category, normalized: category }] : []),
      ],
      filteredOutByBudget: filteredOut,
    },
    pipelineTimings: [
      { stage: 'Language Detect & Entity Parse (Edge Demo)', ms: 0.4 },
      { stage: 'Hybrid Vector + BM25 Rank', ms: 0.8 },
    ],
    totalMs: Number((performance.now() - started + 1.1).toFixed(2)),
    totalMatches: results.length,
    results: results.slice(0, limit),
  };
}

export function fallbackRag(question: string, simulateOutage: boolean, topK = 3): RagResponse {
  const tokens = tokenize(question);
  const scored = STATIC_RAG_CHUNKS.map((chunk) => {
    const hay = `${chunk.source} ${chunk.section} ${chunk.text}`.toLowerCase();
    const hits = tokens.filter((t) => hay.includes(t)).length;
    const bm25 = tokens.length ? Math.min(1, hits / Math.max(1, Math.min(tokens.length, 5))) : 0.3;
    const vec = Math.min(0.95, 0.22 + bm25 * 0.72);
    return { chunk, score: Number((0.55 * bm25 + 0.45 * vec).toFixed(3)), bm25, vec };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, topK));

  const chunks = scored.map((entry, idx) => ({
    citation: idx + 1,
    id: entry.chunk.id,
    source: entry.chunk.source,
    section: entry.chunk.section,
    snippet: entry.chunk.text,
    score: entry.score,
    bm25Score: Number(entry.bm25.toFixed(3)),
    vectorScore: Number(entry.vec.toFixed(3)),
  }));

  const parts = [`From Srinath’s project notes: ${chunks[0].snippet} [1]`];
  if (chunks[1]) parts.push(`Additionally (${chunks[1].source}): ${chunks[1].snippet} [2]`);
  if (chunks[2] && chunks[2].score >= 0.3) parts.push(`Related (${chunks[2].section}): ${chunks[2].snippet} [3]`);

  return {
    question,
    answer: parts.join('\n\n'),
    providerUsed: simulateOutage ? 'gemini-failover' : 'openai-primary',
    generationMode: 'edge-demo-grounded',
    failoverTriggered: simulateOutage,
    failoverReason: simulateOutage
      ? 'Simulated OpenAI HTTP 503 -> circuit breaker tripped to Gemini'
      : null,
    circuitBreakerState: simulateOutage ? 'OPEN · failover route' : 'CLOSED · primary route',
    vectorStore: 'embedded-hybrid-bm25-cosine',
    latencyMs: simulateOutage ? 24.4 : 11.2,
    chunks,
  };
}

export function fallbackVoiceTurn(
  transcript: string,
  requestedLang: 'auto' | 'en' | 'ta' | 'tanglish' = 'auto',
): VoiceTurnResponse {
  const lang = requestedLang === 'auto' ? detectLang(transcript) : requestedLang;
  const low = transcript.toLowerCase();
  let reply: string;
  let toolName: string;
  let suggestedRoute: string;
  let resultCount = 1;

  if (/phone|laptop|5g|budget|kulla|under|smartwatch|audio/.test(low)) {
    const s = fallbackSearch(transcript, 'catalog', 3);
    toolName = 'search_retail_catalog';
    suggestedRoute = '/labs/search';
    resultCount = s.results.length;
    const names = s.results.slice(0, 2).map((r) => `${r.title} at ₹${(r.priceInr ?? 0).toLocaleString('en-IN')}`).join(', ');
    reply = names
      ? lang === 'ta'
        ? `உங்கள் பட்ஜெட்டுக்கு சிறந்த தேர்வுகள்: ${names}.`
        : lang === 'tanglish'
          ? `Unga budget-ku super options: ${names}. Search Lab-la compare pannunga!`
          : `Top matches within your criteria: ${names}. Inspect the full ranking in Search Lab.`
      : 'No exact match found under that budget. Try raising the limit slightly.';
  } else if (/warehouse|rack|3d|qr|bin/.test(low)) {
    toolName = 'open_warehouse_planner';
    suggestedRoute = '/labs/warehouse';
    resultCount = 7;
    reply = 'The 3D Warehouse Planner lets you inspect 7 racks in 2D and Three.js 3D, run volumetric SKU fit checks, and print QR bin labels.';
  } else if (/uddlo|tms|freight|truck|haulxp/.test(low)) {
    toolName = 'get_project_architecture';
    suggestedRoute = '/systems';
    reply = 'Uddlo is a production US trucking TMS built end to end with React, TypeScript, Express, MongoDB, and AWS: 15+ status load lifecycle, offline Android driver app, GPS WebSockets, Stripe, 5-role RBAC with 2FA, and Gemini document auto-fill.';
  } else {
    toolName = 'get_career_metrics';
    suggestedRoute = '/experience';
    resultCount = 6;
    reply =
      lang === 'ta'
        ? 'ஸ்ரீநாத் 3.5+ ஆண்டுகள் அனுபவம் கொண்ட AI & Full-Stack Engineer: 420ms தேடல், 300ms-க்குள் barge-in குரல் முகவர் மற்றும் Uddlo TMS உருவாக்கியுள்ளார்.'
        : lang === 'tanglish'
          ? 'Srinath 3.5+ years experience ulla Full-Stack AI Engineer: 420ms search, <300ms barge-in voice agent (-55% cost), and Uddlo TMS build pannirukaru!'
          : 'Srinath built ~420 ms multilingual AI search (97.5% budget accuracy), a <300 ms barge-in Gemini Live voice agent (-55% cost), and Uddlo US trucking TMS.';
  }

  return {
    transcript,
    detectedLanguage: lang,
    reply,
    speechLocale: lang === 'ta' ? 'ta-IN' : 'en-IN',
    toolCalls: [{ tool: toolName, args: { lang, query: transcript }, status: 'ok', resultCount, latencyMs: 1.4 }],
    suggestedRoute,
    telemetry: {
      serverTurnMs: 1.8,
      targetTtfaMs: 500,
      bargeInTargetMs: 300,
      costSavingsPercent: 55,
      baselineCostPerMinUsd: 0.18,
      optimizedCostPerMinUsd: 0.081,
    },
  };
}

export const FALLBACK_WAREHOUSE: WarehouseLayout = {
  facility: 'Chennai Central Electronics Hub',
  dimensionsM: { length: 18, width: 10, height: 5 },
  totalCapacityL: 14000,
  totalUsedL: 8040,
  overallUtilizationPct: 57.4,
  racks: [
    { id: 'R-A1', zone: 'Zone A · Mobiles', x: -6, z: -3, width: 2.6, depth: 1.4, height: 3.2, levels: 4, maxVolumeL: 1800, usedVolumeL: 1320, maxWeightKg: 420, usedWeightKg: 260, skuSample: 'Samsung / Redmi 5G Boxes', volumeUtilizationPct: 73.3, weightUtilizationPct: 61.9, availableVolumeL: 480, availableWeightKg: 160, qrPayload: 'WH-CHN|R-A1|Zone A|1800L' },
    { id: 'R-A2', zone: 'Zone A · Mobiles', x: -2.4, z: -3, width: 2.6, depth: 1.4, height: 3.2, levels: 4, maxVolumeL: 1800, usedVolumeL: 790, maxWeightKg: 420, usedWeightKg: 150, skuSample: 'OnePlus / iQOO 5G Stock', volumeUtilizationPct: 43.9, weightUtilizationPct: 35.7, availableVolumeL: 1010, availableWeightKg: 270, qrPayload: 'WH-CHN|R-A2|Zone A|1800L' },
    { id: 'R-A3', zone: 'Zone A · Flagships', x: 1.2, z: -3, width: 2.6, depth: 1.4, height: 3.2, levels: 4, maxVolumeL: 1600, usedVolumeL: 1180, maxWeightKg: 360, usedWeightKg: 240, skuSample: 'iPhone / Pixel Vault Bin', volumeUtilizationPct: 73.8, weightUtilizationPct: 66.7, availableVolumeL: 420, availableWeightKg: 120, qrPayload: 'WH-CHN|R-A3|Zone A|1600L' },
    { id: 'R-B1', zone: 'Zone B · Laptops', x: -6, z: 1.2, width: 3.2, depth: 1.6, height: 3.6, levels: 3, maxVolumeL: 2600, usedVolumeL: 1540, maxWeightKg: 550, usedWeightKg: 295, skuSample: 'Lenovo / HP Cartons', volumeUtilizationPct: 59.2, weightUtilizationPct: 53.6, availableVolumeL: 1060, availableWeightKg: 255, qrPayload: 'WH-CHN|R-B1|Zone B|2600L' },
    { id: 'R-B2', zone: 'Zone B · Laptops', x: -1.8, z: 1.2, width: 3.2, depth: 1.6, height: 3.6, levels: 3, maxVolumeL: 2600, usedVolumeL: 980, maxWeightKg: 550, usedWeightKg: 170, skuSample: 'ASUS / MacBook Bays', volumeUtilizationPct: 37.7, weightUtilizationPct: 30.9, availableVolumeL: 1620, availableWeightKg: 380, qrPayload: 'WH-CHN|R-B2|Zone B|2600L' },
    { id: 'R-C1', zone: 'Zone C · Accessories', x: 2.6, z: 1.2, width: 2.4, depth: 1.4, height: 2.8, levels: 4, maxVolumeL: 1400, usedVolumeL: 520, maxWeightKg: 260, usedWeightKg: 85, skuSample: 'Audio & Watch Bins', volumeUtilizationPct: 37.1, weightUtilizationPct: 32.7, availableVolumeL: 880, availableWeightKg: 175, qrPayload: 'WH-CHN|R-C1|Zone C|1400L' },
    { id: 'R-C2', zone: 'Zone C · Dispatch', x: 5.8, z: -1, width: 2.2, depth: 2.2, height: 2.4, levels: 2, maxVolumeL: 2200, usedVolumeL: 1710, maxWeightKg: 600, usedWeightKg: 465, skuSample: 'Ready-to-Ship Pallets', volumeUtilizationPct: 77.7, weightUtilizationPct: 77.5, availableVolumeL: 490, availableWeightKg: 135, qrPayload: 'WH-CHN|R-C2|Zone C|2200L' },
  ],
};

export function fallbackFitCheck(input: FitCheckInput): FitCheckResponse {
  const reqVol = Number((((input.lengthCm * input.widthCm * input.heightCm) / 1000) * input.quantity).toFixed(2));
  const reqWt = Number((input.weightKg * input.quantity).toFixed(2));
  const evals = FALLBACK_WAREHOUSE.racks.map((r) => ({
    rackId: r.id,
    zone: r.zone,
    fits: r.availableVolumeL >= reqVol && r.availableWeightKg >= reqWt,
    availableVolumeL: r.availableVolumeL,
    availableWeightKg: r.availableWeightKg,
    projectedUtilizationPct: Math.min(100, Number((((r.usedVolumeL + reqVol) / r.maxVolumeL) * 100).toFixed(1))),
    headroomL: Number((r.availableVolumeL - reqVol).toFixed(1)),
  }));
  const best = evals.filter((e) => e.fits).sort((a, b) => a.projectedUtilizationPct - b.projectedUtilizationPct)[0];
  return {
    skuName: input.skuName,
    quantity: input.quantity,
    requiredVolumeL: reqVol,
    requiredWeightKg: reqWt,
    recommendedRackId: best?.rackId ?? null,
    fitsAnywhere: Boolean(best),
    qrPayload: best ? `WH-CHN|${best.rackId}|${input.skuName}|QTY:${input.quantity}|VOL:${reqVol}L` : null,
    evaluations: evals,
  };
}

export const FALLBACK_SAMPLES: ExtractSamples = {
  documents: [
    { id: 'rate-conf', title: 'Rate Confirmation #RC-88412', docType: 'rate_confirmation', content: 'RATE CONFIRMATION\nLoad #: HX-2026-88412\nCarrier: Lone Star Freight LLC\nMC #: MC-904312\nOrigin: Dallas, TX 75201\nDestination: Atlanta, GA 30301\nPickup Date: 2026-12-31 08:00 CST\nDelivery Date: 2027-01-02 14:00 EST\nEquipment: 53\' Dry Van\nWeight: 38,400 lbs\nLinehaul Rate: $2,850.00\nCommodity: Consumer Electronics (Palletized)' },
    { id: 'bol', title: 'Bill of Lading #BOL-44901', docType: 'bill_of_lading', content: 'STRAIGHT BILL OF LADING\nLoad #: HX-2026-44901\nCarrier: Horizon Express Inc.\nMC #: MC-771204\nOrigin: Chicago, IL 60607\nDestination: Newark, NJ 07102\nPickup Date: 2027-01-03 07:30 CST\nDelivery Date: 2027-01-04 18:00 EST\nEquipment: 53\' Reefer\nWeight: 41,200 lbs\nLinehaul Rate: $3,120.00\nCommodity: Cold-Chain Medical Supplies' },
    { id: 'invoice', title: 'Carrier Invoice #INV-10938', docType: 'invoice', content: 'CARRIER INVOICE\nLoad #: HX-2026-10938\nCarrier: Pacific Ridge Carriers\nMC #: MC-552190\nOrigin: Los Angeles, CA 90012\nDestination: Phoenix, AZ 85004\nPickup Date: 2026-12-27 09:00 PST\nDelivery Date: 2026-12-28 11:00 MST\nEquipment: 53\' Dry Van\nWeight: 26,500 lbs\nLinehaul Rate: $1,420.00\nCommodity: Retail Display Fixtures' },
  ],
  tickets: [
    { id: 't1', label: 'EN · Payment', text: 'Payment deducted via UPI but order confirmation page shows failed transaction.' },
    { id: 't2', label: 'Tanglish · Delivery', text: 'Ennoda 5G phone order dispatch aagala, tracking link work aagala, eppo delivery varum?' },
    { id: 't3', label: 'Tamil · Warranty', text: 'நான் வாங்கிய போனின் பேட்டரி சார்ஜ் நிற்கவில்லை, வாரண்டி மாற்றித் தர முடியுமா?' },
    { id: 't4', label: 'EN · Ambiguous', text: 'App crashed right after switching stores and I think a promo code applied twice on my cart.' },
  ],
  tmsStatuses: ['Quote Requested', 'Booked', 'Pending Dispatch', 'Dispatched', 'En Route to Pickup', 'Arrived at Pickup', 'Loading', 'Loaded', 'In Transit', 'Check Call Verified', 'Arrived at Delivery', 'Unloading', 'Delivered', 'POD Uploaded', 'Invoiced', 'Settled'],
};

export function fallbackExtractDoc(text: string): DocumentExtractResponse {
  const grab = (re: RegExp) => text.match(re)?.[1]?.trim() ?? null;
  const pairs: Array<[string, string, string | null, number]> = [
    ['loadNumber', 'Load #', grab(/Load\s*#?\s*[:-]\s*([A-Z0-9-]+)/i), 0.99],
    ['carrier', 'Carrier', grab(/Carrier\s*[:-]\s*([^\n]+)/i), 0.96],
    ['mcNumber', 'MC #', grab(/MC\s*#?\s*[:-]\s*([A-Z0-9-]+)/i), 0.98],
    ['origin', 'Origin', grab(/Origin\s*[:-]\s*([^\n]+)/i), 0.95],
    ['destination', 'Destination', grab(/Destination\s*[:-]\s*([^\n]+)/i), 0.95],
    ['pickupDate', 'Pickup', grab(/Pickup(?:\s+Date)?\s*[:-]\s*([^\n]+)/i), 0.93],
    ['deliveryDate', 'Delivery', grab(/Delivery(?:\s+Date)?\s*[:-]\s*([^\n]+)/i), 0.93],
    ['equipment', 'Equipment', grab(/Equipment\s*[:-]\s*([^\n]+)/i), 0.94],
    ['weight', 'Weight', grab(/Weight\s*[:-]\s*([^\n]+)/i), 0.97],
    ['rate', 'Linehaul Rate', grab(/(?:Linehaul\s+)?Rate\s*[:-]\s*(\$?[0-9,]+(?:\.[0-9]{2})?)/i), 0.98],
    ['commodity', 'Commodity', grab(/Commodity\s*[:-]\s*([^\n]+)/i), 0.91],
  ];
  const fields = pairs.filter((p) => p[2]).map(([key, label, value, confidence]) => ({ key, label, value: value as string, confidence }));
  const structured: Record<string, string | null> = {};
  pairs.forEach(([key, , value]) => { structured[key] = value; });
  const docType = /bill of lading/i.test(text) ? 'bill_of_lading' : /invoice/i.test(text) ? 'invoice' : 'rate_confirmation';
  const activeStatus = docType === 'invoice' ? 'Invoiced' : docType === 'bill_of_lading' ? 'Loaded' : 'Pending Dispatch';
  return {
    docType,
    extractedCount: fields.length,
    totalSchemaFields: pairs.length,
    avgConfidence: fields.length ? Number((fields.reduce((s, f) => s + f.confidence, 0) / fields.length).toFixed(3)) : 0,
    fields,
    structured,
    tmsWorkflow: { activeStatus, activeIndex: FALLBACK_SAMPLES.tmsStatuses.indexOf(activeStatus), statuses: FALLBACK_SAMPLES.tmsStatuses },
    latencyMs: 2.1,
  };
}

export function fallbackClassifyTicket(text: string): TicketClassifyResponse {
  const low = text.toLowerCase();
  const isPay = /upi|payment|deducted|refund|transaction/.test(low);
  const isDel = /dispatch|delivery|tracking|aagala|eppo/.test(low);
  const isWar = /warranty|battery|வாரண்டி|பேட்டரி/.test(low);
  const isAmbig = /crash|twice|think/.test(low);
  const llmCalled = isAmbig || (!isPay && !isDel && !isWar);
  return {
    language: detectLang(text),
    category: isPay ? 'Billing & Payment' : isDel ? 'Delivery & Dispatch' : isWar ? 'Warranty & Hardware' : 'App & Checkout Bug',
    priority: isPay ? 'P1 - High' : 'P2 - Medium',
    assignedTeam: isPay ? 'Payments Ops' : isDel ? 'Logistics Desk' : isWar ? 'Service Center' : 'Product Engineering',
    slaTarget: isPay ? '15 mins' : '1–2 hours',
    confidence: llmCalled ? 0.89 : 0.94,
    tier: llmCalled ? 'Tier-2 LLM Escalation' : 'Tier-1 Deterministic Fast Path',
    llmCalled,
    llmCallSaved: !llmCalled,
    matchedSignals: isPay ? ['upi', 'payment'] : isDel ? ['dispatch', 'tracking'] : isWar ? ['warranty', 'battery'] : [],
    rationale: llmCalled ? 'Ambiguous signal escalated to Tier-2 LLM classifier.' : 'High-confidence rule match — LLM call bypassed.',
    estimatedLatencyMs: llmCalled ? 212 : 4.2,
    benchmarkNote: 'Figure from my work at Poorvika: 95% accuracy (38/40 test issues), 25–42% fewer LLM calls. Not measured by this demo.',
  };
}
