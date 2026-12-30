import type { ServedBy } from '@/shared/honesty/runMode';

export interface SampleDocument {
  id: string;
  title: string;
  docType: string;
  content: string;
}

export interface SampleTicket {
  id: string;
  label: string;
  text: string;
}

export interface ExtractSamples {
  documents: SampleDocument[];
  tickets: SampleTicket[];
  tmsStatuses: string[];
}

/** A field a pattern found. A pattern finds a field or not; there is no confidence score. */
export interface ExtractedField {
  key: string;
  label: string;
  value: string;
}

export interface DocumentExtractResponse {
  docType: string;
  extractedCount: number;
  totalSchemaFields: number;
  fields: ExtractedField[];
  structured: Record<string, string | null>;
  tmsWorkflow: {
    activeStatus: string;
    activeIndex: number;
    statuses: string[];
  };
  /** Measured where the extraction ran (server or browser). */
  latencyMs: number;
  /** Set by the client: who actually served this result. */
  servedBy?: ServedBy;
}

export interface TicketClassifyResponse {
  language: string;
  category: string;
  priority: string;
  assignedTeam: string;
  slaTarget: string;
  tier: string;
  /** True when rules alone cannot decide. The demo never calls an LLM; it only says so. */
  needsLlm: boolean;
  matchedSignals: string[];
  rationale: string;
  /** Measured where the classification ran (server or browser). */
  latencyMs: number;
  benchmarkNote: string;
  /** Set by the client: who actually served this result. */
  servedBy?: ServedBy;
}
