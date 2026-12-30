import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Route, Routes } from 'react-router';
import ContactPage from '@/features/contact/ContactPage';
import ExperiencePage from '@/features/experience/ExperiencePage';
import LabsPage from '@/features/labs/LabsPage';
import MetricsPage from '@/features/metrics/MetricsPage';
import SecurityPage from '@/features/security/SecurityPage';
import SystemsPage from '@/features/systems/SystemsPage';
import { PageHeader } from '@/shared/components/PageHeader';
import { setBackendAvailable } from '@/shared/api/httpClient';
import { renderWithProviders } from '@/test/render';

describe('PageHeader', () => {
  it('puts the label, one main heading and the lead text in that order', () => {
    renderWithProviders(
      <PageHeader eyebrow="METRICS AND METHODS" title="Every number">
        How to read it.
      </PageHeader>,
    );
    const heading = screen.getByRole('heading', { level: 1, name: 'Every number' });
    expect(heading.previousElementSibling).toHaveTextContent('METRICS AND METHODS');
    expect(heading.nextElementSibling).toHaveTextContent('How to read it.');
    // The label is a paragraph, not a heading, so the page still has a single main heading.
    expect(screen.getAllByRole('heading')).toHaveLength(1);
  });
});

describe('Every inner page starts with the shared title block', () => {
  const PAGES: [string, () => JSX.Element, string][] = [
    ['Systems', () => <SystemsPage />, 'Flagship Systems & GitHub Archive'],
    ['Experience', () => <ExperiencePage />, 'Experience, Skills & Credentials'],
    ['Metrics', () => <MetricsPage />, 'Every number on this site, and how to read it'],
    ['Security', () => <SecurityPage />, 'What this site enforces, and how to check it'],
    ['Contact', () => <ContactPage />, "Let's build production AI together."],
    [
      'Demos',
      () => (
        <Routes>
          <Route path="/labs/:labId" element={<LabsPage />} />
        </Routes>
      ),
      'Interactive Engineering Labs',
    ],
  ];

  it.each(PAGES)('%s has exactly one main heading with a label above it', (name, page, title) => {
    setBackendAvailable(false);
    renderWithProviders(page(), { route: name === 'Demos' ? '/labs/search' : '/' });
    const mainHeadings = screen.getAllByRole('heading', { level: 1 });
    expect(mainHeadings).toHaveLength(1);
    expect(mainHeadings[0]).toHaveTextContent(title);
    const label = mainHeadings[0]?.previousElementSibling;
    expect(label?.tagName).toBe('P');
    expect(label?.textContent).toBe(label?.textContent?.toUpperCase());
  });

  it('the Experience page does not call its timeline "verified"', () => {
    renderWithProviders(<ExperiencePage />);
    expect(document.body.textContent).not.toMatch(/verified/i);
  });
});
