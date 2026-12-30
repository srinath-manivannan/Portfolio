/**
 * Voice turn: a keyword router picks a tool and builds the spoken reply.
 * TypeScript port of `backend/src/app/features/voice/service.py`.
 *
 * The router is a set of keyword rules, not a model. One tool is real in this demo
 * (`search_retail_catalog` runs the demo search engine); the other three return fixed
 * answers. Every `latencyMs` is measured. `productionFigures` come from the production agent
 * built at work and are not measured here.
 */
import type { VoiceToolCall, VoiceTurnResponse } from '@/features/voice/voice.types';
import { DEMO_DATA } from './demoData';
import { PORTFOLIO_DATA } from './portfolioData';
import { msSince, withThousands } from './pyNumbers';
import { runSearch } from './searchEngine';
import { analyzeQuery } from './textAnalysis';

type Language = 'auto' | 'en' | 'ta' | 'tanglish';

const { searchWords, warehouseWords, tmsWords, productionFigures } = DEMO_DATA.voice;

const includesAny = (text: string, words: readonly string[]): boolean =>
  words.some((word) => text.includes(word));

export function runVoiceTurn(transcript: string, language: Language = 'auto'): VoiceTurnResponse {
  const started = performance.now();
  const analysis = analyzeQuery(transcript);
  const lang = language !== 'auto' ? language : analysis.language;
  const low = analysis.normalized.toLowerCase();

  const toolCalls: VoiceToolCall[] = [];
  let reply = '';
  let suggestedRoute: string | null = null;

  const toolStarted = performance.now();
  if (includesAny(low, searchWords)) {
    const found = runSearch(transcript, 'catalog', 3).results;
    toolCalls.push({
      tool: 'search_retail_catalog',
      args: { query: transcript, maxBudgetInr: analysis.maxBudget, lang },
      status: 'ok',
      resultCount: found.length,
      latencyMs: msSince(toolStarted),
    });
    if (found.length) {
      const names = found
        .slice(0, 2)
        .map((item) => `${item.title} at ₹${withThousands(item.priceInr ?? 0)}`)
        .join(', ');
      if (lang === 'ta') {
        reply = `உங்கள் பட்ஜெட்டுக்கு சிறந்த தேர்வுகள்: ${names}. முழு விவரங்களை Search Lab-ல் பார்க்கலாம்.`;
      } else if (lang === 'tanglish') {
        reply = `Unga budget-ku super options: ${names}. Innum compare panna Search Lab open pannunga!`;
      } else {
        reply = `Top matches within your criteria: ${names}. You can inspect the ranking pipeline in Search Lab.`;
      }
    } else {
      reply =
        'I checked the catalog but found no exact match under that constraint. Try raising the budget slightly.';
    }
    suggestedRoute = '/labs/search';
  } else if (includesAny(low, warehouseWords)) {
    const rackCount = DEMO_DATA.warehouse.racks.length;
    toolCalls.push({
      tool: 'open_warehouse_planner',
      args: { mode: '3d-orbit', heatmap: true },
      status: 'ok',
      resultCount: rackCount,
      latencyMs: msSince(toolStarted),
    });
    reply =
      `The 3D Warehouse Layout Planner lets you inspect ${rackCount} racks in 2D and Three.js 3D, ` +
      'run volumetric SKU fit checks, and print scannable QR bin labels.';
    suggestedRoute = '/labs/warehouse';
  } else if (includesAny(low, tmsWords)) {
    toolCalls.push({
      tool: 'get_project_architecture',
      args: { projectId: 'uddlo-tms' },
      status: 'ok',
      resultCount: PORTFOLIO_DATA.projects.filter((project) => project.id === 'uddlo-tms').length,
      latencyMs: msSince(toolStarted),
    });
    reply =
      'Uddlo is a production US trucking TMS built end to end with React, TypeScript, Express, ' +
      'MongoDB, and AWS. It spans a 15+ status load lifecycle, offline Android driver app, ' +
      'live GPS WebSockets, Stripe billing, 5-role RBAC with 2FA, and Gemini document auto-fill.';
    suggestedRoute = '/systems';
  } else {
    toolCalls.push({
      tool: 'get_career_metrics',
      args: { focus: 'ai-engineering' },
      status: 'ok',
      resultCount: null,
      latencyMs: msSince(toolStarted),
    });
    if (lang === 'ta') {
      reply =
        'ஸ்ரீநாத் 3.5+ ஆண்டுகள் அனுபவம் கொண்ட AI மற்றும் Full-Stack Engineer. ' +
        '420ms தமிழ்/Tanglish தேடல், 300ms-க்குள் barge-in கொண்ட குரல் முகவர், ' +
        'மற்றும் Uddlo TMS ஆகியவற்றை உருவாக்கியுள்ளார்.';
    } else if (lang === 'tanglish') {
      reply =
        'Srinath 3.5+ years experience ulla Full-Stack AI Engineer. ' +
        '420ms multilingual search, under 300ms barge-in voice agent (-55% cost), ' +
        'and Uddlo US trucking TMS end-to-end build pannirukaru!';
    } else {
      reply =
        'Srinath Manivannan is a Full-Stack AI Engineer with 3.5+ years of experience. ' +
        'His highlights include ~420 ms multilingual search (97.5% budget accuracy), ' +
        'a Gemini Live voice agent with <300 ms barge-in and 55% lower cost, and Uddlo TMS.';
    }
    suggestedRoute = '/experience';
  }

  return {
    transcript,
    detectedLanguage: lang,
    reply,
    speechLocale: lang === 'ta' ? 'ta-IN' : 'en-IN',
    toolCalls,
    suggestedRoute,
    turnMs: msSince(started),
    productionFigures: { ...productionFigures },
  };
}
