export const API_ENDPOINTS = {
  healthz: '/healthz',
  portfolio: {
    profile: '/portfolio/profile',
    experience: '/portfolio/experience',
    projects: '/portfolio/projects',
    repos: '/portfolio/repos',
    skills: '/portfolio/skills',
    securityPosture: '/portfolio/security-posture',
  },
  search: {
    query: '/search/query',
  },
  rag: {
    ask: '/rag/ask',
  },
  extract: {
    samples: '/extract/samples',
    document: '/extract/document',
    classifyTicket: '/extract/classify-ticket',
  },
  voice: {
    turn: '/voice/turn',
    wsPath: '/api/v1/voice/ws',
  },
  warehouse: {
    layout: '/warehouse/layout',
    fitCheck: '/warehouse/fit-check',
  },
  contact: {
    inquiry: '/contact/inquiry',
  },
} as const;
