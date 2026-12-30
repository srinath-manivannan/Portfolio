const SITE = 'Srinath Manivannan';

const TITLES: Array<{ match: RegExp; title: string }> = [
  { match: /^\/$/, title: `${SITE} — Full-Stack AI Engineer` },
  { match: /^\/labs\/search/, title: `Multilingual search demo · ${SITE}` },
  { match: /^\/labs\/rag/, title: `RAG and failover demo · ${SITE}` },
  { match: /^\/labs\/voice/, title: `Voice agent demo · ${SITE}` },
  { match: /^\/labs\/warehouse/, title: `3D warehouse planner demo · ${SITE}` },
  { match: /^\/labs\/extract/, title: `Document extraction and ticket triage demo · ${SITE}` },
  { match: /^\/labs/, title: `Interactive demos · ${SITE}` },
  { match: /^\/systems/, title: `Systems and GitHub · ${SITE}` },
  { match: /^\/experience/, title: `Experience · ${SITE}` },
  { match: /^\/metrics/, title: `Metrics and methods · ${SITE}` },
  { match: /^\/security/, title: `Security posture · ${SITE}` },
  { match: /^\/contact/, title: `Contact · ${SITE}` },
  { match: /^\/admin/, title: `Owner area · ${SITE}` },
];

/** Browser tab title for a route, so history, bookmarks and screen readers name each page. */
export function titleForPath(pathname: string): string {
  return TITLES.find((entry) => entry.match.test(pathname))?.title ?? TITLES[0].title;
}
