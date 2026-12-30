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

export interface ExtractedField {
  key: string;
  label: string;
  value: string;
  confidence: number;
}

export interface DocumentExtractResponse {
  docType: string;
  extractedCount: number;
  totalSchemaFields: number;
  avgConfidence: number;
  fields: ExtractedField[];
  structured: Record<string, string | null>;
  tmsWorkflow: {
    activeStatus: string;
    activeIndex: number;
    statuses: string[];
  };
  latencyMs: number;
}

export interface TicketClassifyResponse {
  language: string;
  category: string;
  priority: string;
  assignedTeam: string;
  slaTarget: string;
  confidence: number;
  tier: string;
  llmCalled: boolean;
  llmCallSaved: boolean;
  matchedSignals: string[];
  rationale: string;
  estimatedLatencyMs: number;
  benchmarkNote: string;
}
