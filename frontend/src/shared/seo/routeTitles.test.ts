// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { applyRouteMeta, metaForPath, titleForPath } from '@/shared/seo/routeTitles';

const PUBLIC_PAGES = [
  '/',
  '/labs/search',
  '/labs/rag',
  '/labs/voice',
  '/labs/warehouse',
  '/labs/extract',
  '/systems',
  '/experience',
  '/metrics',
  '/security',
  '/contact',
];

describe('titleForPath', () => {
  it('names each public page', () => {
    expect(titleForPath('/')).toBe('Srinath Manivannan — Full-Stack AI Engineer');
    expect(titleForPath('/labs/voice')).toMatch(/^Voice agent demo/);
    expect(titleForPath('/metrics')).toMatch(/^Metrics and methods/);
    expect(titleForPath('/contact')).toMatch(/^Contact/);
    expect(titleForPath('/security/')).toMatch(/^Security checks/);
  });

  it('gives every public page its own title and description', () => {
    const titles = PUBLIC_PAGES.map((path) => metaForPath(path).title);
    const descriptions = PUBLIC_PAGES.map((path) => metaForPath(path).description);
    expect(new Set(titles).size).toBe(PUBLIC_PAGES.length);
    expect(new Set(descriptions).size).toBe(PUBLIC_PAGES.length);
    for (const description of descriptions) {
      expect(description.length).toBeGreaterThan(40);
      expect(description.length).toBeLessThanOrEqual(200);
    }
  });

  it('says "Page not found" for an address that is not a page', () => {
    for (const path of ['/nope', '/security-notes', '/systems/extra', '/admin', '/admin/other']) {
      expect(metaForPath(path), path).toMatchObject({ known: false, indexable: false });
      expect(titleForPath(path)).toBe('Page not found · Srinath Manivannan');
    }
  });

  it('keeps the owner area out of search results', () => {
    expect(metaForPath('/admin/login')).toMatchObject({ known: true, indexable: false });
    expect(metaForPath('/admin/dashboard')).toMatchObject({ known: true, indexable: false });
    for (const path of PUBLIC_PAGES) expect(metaForPath(path).indexable, path).toBe(true);
  });
});

describe('applyRouteMeta', () => {
  function page(): Document {
    const doc = document.implementation.createHTMLDocument('start');
    doc.head.innerHTML = `
      <meta name="description" content="home" />
      <link rel="canonical" href="https://srinath-portfolio-jet.vercel.app/" />
      <meta property="og:url" content="https://srinath-portfolio-jet.vercel.app/" />
      <meta property="og:title" content="home" />
      <meta name="twitter:title" content="home" />`;
    return doc;
  }
  const attr = (doc: Document, selector: string, name: string): string | null =>
    doc.querySelector(selector)?.getAttribute(name) ?? null;

  it('sets the title, description and the address search engines should keep', () => {
    const doc = page();
    applyRouteMeta('/metrics/', doc);
    expect(doc.title).toBe('Metrics and methods · Srinath Manivannan');
    expect(attr(doc, 'meta[name="description"]', 'content')).toMatch(/Every number on this site/);
    expect(attr(doc, 'link[rel="canonical"]', 'href')).toBe('https://srinath-portfolio-jet.vercel.app/metrics');
    expect(attr(doc, 'meta[property="og:url"]', 'content')).toBe('https://srinath-portfolio-jet.vercel.app/metrics');
    expect(attr(doc, 'meta[property="og:title"]', 'content')).toBe(doc.title);
    expect(doc.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('marks a missing page and the owner area "noindex", and clears the mark on a real page', () => {
    const doc = page();
    applyRouteMeta('/no-such-page', doc);
    expect(attr(doc, 'meta[name="robots"]', 'content')).toBe('noindex');
    expect(attr(doc, 'link[rel="canonical"]', 'href')).toBe('https://srinath-portfolio-jet.vercel.app/');

    applyRouteMeta('/admin/login', doc);
    expect(doc.querySelectorAll('meta[name="robots"]')).toHaveLength(1);

    applyRouteMeta('/', doc);
    expect(doc.querySelector('meta[name="robots"]')).toBeNull();
    expect(attr(doc, 'link[rel="canonical"]', 'href')).toBe('https://srinath-portfolio-jet.vercel.app/');
  });

  it('never names the current host as the real site (preview deployments)', () => {
    const doc = page();
    applyRouteMeta('/contact', doc);
    expect(attr(doc, 'link[rel="canonical"]', 'href')).not.toContain('localhost');
  });
});
