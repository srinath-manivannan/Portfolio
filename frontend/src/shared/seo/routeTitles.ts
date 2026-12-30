const SITE = 'Srinath Manivannan';

export interface RouteMeta {
  title: string;
  /** One or two sentences for search results and link previews. */
  description: string;
  /** False for pages that should not appear in search results (owner area, missing pages). */
  indexable: boolean;
  /** False when the address matches no page of the site. */
  known: boolean;
}

interface RouteRule {
  match: RegExp;
  title: string;
  description: string;
  indexable?: boolean;
}

const HOME_DESCRIPTION =
  'Srinath Manivannan, Full-Stack AI Engineer in Chennai. Multilingual LLM search, real-time voice agents, RAG and Uddlo, a US trucking TMS. Interactive demos, plus every metric with its test size.';

// Each pattern matches exactly the addresses the router serves (see App.tsx), with or without
// a trailing slash. Anything else is a missing page.
const ROUTES: RouteRule[] = [
  { match: /^\/$/, title: `${SITE} — Full-Stack AI Engineer`, description: HOME_DESCRIPTION },
  {
    match: /^\/labs\/search\/?$/,
    title: `Multilingual search demo · ${SITE}`,
    description: 'Search in English, Tamil or Tanglish and see language detection, the budget filter and BM25 + vector ranking at work.',
  },
  {
    match: /^\/labs\/rag\/?$/,
    title: `RAG and failover demo · ${SITE}`,
    description: 'Ask about the projects and see the retrieved passages, the citations and the OpenAI-to-Gemini failover route.',
  },
  {
    match: /^\/labs\/voice\/?$/,
    title: `Voice agent demo · ${SITE}`,
    description: 'Speak or type a turn, follow the tool-call trace and try a barge-in interrupt in your browser.',
  },
  {
    match: /^\/labs\/warehouse\/?$/,
    title: `3D warehouse planner demo · ${SITE}`,
    description: 'A 3D and 2D warehouse plan with a volume and weight fit check and printable QR bin labels.',
  },
  {
    match: /^\/labs\/extract\/?$/,
    title: `Document extraction and ticket triage demo · ${SITE}`,
    description: 'Turn a freight rate confirmation into structured fields and route support tickets in two tiers.',
  },
  {
    match: /^\/labs(\/[^/]+)?\/?$/,
    title: `Interactive demos · ${SITE}`,
    description: 'Small working rebuilds of the systems on the resume: search, RAG, voice, warehouse planning and document extraction.',
  },
  {
    match: /^\/systems\/?$/,
    title: `Systems and GitHub · ${SITE}`,
    description: 'Architecture of the systems built at Poorvika, Haulxp (Uddlo TMS) and HEPL, with the public GitHub repositories.',
  },
  {
    match: /^\/experience\/?$/,
    title: `Experience · ${SITE}`,
    description: 'Work history, skills, education and certifications of Srinath Manivannan.',
  },
  {
    match: /^\/metrics\/?$/,
    title: `Metrics and methods · ${SITE}`,
    description: 'Every number on this site with its baseline, its test size and how to read it.',
  },
  {
    match: /^\/security\/?$/,
    title: `Security checks · ${SITE}`,
    description: 'Security checks measured in your browser, bad requests you can send to the API, and every rule with the test that guards it.',
  },
  {
    match: /^\/contact\/?$/,
    title: `Contact · ${SITE}`,
    description: 'Send a message to Srinath Manivannan about an AI engineer, full-stack or forward deployed role.',
  },
  {
    match: /^\/admin\/(login|dashboard)\/?$/,
    title: `Owner area · ${SITE}`,
    description: 'Owner sign-in.',
    indexable: false,
  },
];

const NOT_FOUND: RouteMeta = {
  title: `Page not found · ${SITE}`,
  description: 'This address does not match a page of the site.',
  indexable: false,
  known: false,
};

/** Title, description and search visibility for an address. */
export function metaForPath(pathname: string): RouteMeta {
  const rule = ROUTES.find((entry) => entry.match.test(pathname));
  if (!rule) return NOT_FOUND;
  return { title: rule.title, description: rule.description, indexable: rule.indexable ?? true, known: true };
}

/** Browser tab title for a route, so history, bookmarks and screen readers name each page. */
export function titleForPath(pathname: string): string {
  return metaForPath(pathname).title;
}

function setContent(doc: Document, selector: string, content: string): void {
  doc.querySelector(selector)?.setAttribute('content', content);
}

/**
 * Makes the page head match the page on screen: title, description, the address search
 * engines should keep (canonical), link-preview tags, and "noindex" for the owner area and
 * for missing pages. The canonical host is the one written in index.html, so a preview
 * deployment never names itself as the real site.
 */
export function applyRouteMeta(pathname: string, doc: Document = document): RouteMeta {
  const meta = metaForPath(pathname);
  doc.title = meta.title;
  setContent(doc, 'meta[name="description"]', meta.description);
  setContent(doc, 'meta[property="og:title"]', meta.title);
  setContent(doc, 'meta[name="twitter:title"]', meta.title);

  const canonical = doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  const current = canonical?.getAttribute('href');
  if (canonical && current) {
    try {
      const origin = new URL(current).origin;
      const path = meta.indexable ? pathname.replace(/\/+$/, '') || '/' : '/';
      const address = `${origin}${path}`;
      canonical.setAttribute('href', address);
      setContent(doc, 'meta[property="og:url"]', address);
    } catch {
      // A canonical link that is not a full address is left as it is.
    }
  }

  const robots = doc.querySelector('meta[name="robots"]');
  if (meta.indexable) {
    robots?.remove();
  } else if (robots) {
    robots.setAttribute('content', 'noindex');
  } else {
    const tag = doc.createElement('meta');
    tag.setAttribute('name', 'robots');
    tag.setAttribute('content', 'noindex');
    doc.head.appendChild(tag);
  }
  return meta;
}
