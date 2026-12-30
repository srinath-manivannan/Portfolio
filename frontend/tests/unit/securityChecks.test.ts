// @vitest-environment node
/**
 * The Security page lists what the site enforces. This test opens the two files each entry
 * names and looks for the text it quotes, so an entry cannot stay on the page after its rule
 * or its test was removed or renamed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CHECK_AREAS,
  KNOWN_LIMITS,
  SECURITY_CHECKS,
} from '../../src/features/security/securityChecks';

const repoRoot = path.resolve(import.meta.dirname, '../../..');

function read(relative: string): string | null {
  const file = path.resolve(repoRoot, relative);
  // A path must stay inside the repository.
  if (!file.startsWith(repoRoot + path.sep)) return null;
  return fs.existsSync(file) && fs.statSync(file).isFile() ? fs.readFileSync(file, 'utf8') : null;
}

describe('security checks listed on the Security page', () => {
  it('has unique ids and uses only known areas', () => {
    const ids = SECURITY_CHECKS.map((check) => check.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const check of SECURITY_CHECKS) expect(CHECK_AREAS).toContain(check.area);
    for (const area of CHECK_AREAS) {
      expect(SECURITY_CHECKS.some((check) => check.area === area), `area "${area}" is empty`).toBe(true);
    }
  });

  it.each(SECURITY_CHECKS)('$id: the rule file exists and holds the quoted text', (check) => {
    const source = read(check.enforcedIn);
    expect(source, `${check.enforcedIn} is missing`).not.toBeNull();
    expect(source, `"${check.proof}" not found in ${check.enforcedIn}`).toContain(check.proof);
  });

  it.each(SECURITY_CHECKS)('$id: the test file exists and holds the named test', (check) => {
    const source = read(check.checkedBy);
    expect(source, `${check.checkedBy} is missing`).not.toBeNull();
    expect(source, `"${check.test}" not found in ${check.checkedBy}`).toContain(check.test);
  });

  it('every claim and every limit is one plain sentence or two, without rule numbers', () => {
    for (const text of [...SECURITY_CHECKS.map((check) => check.claim), ...KNOWN_LIMITS]) {
      expect(text.length, text).toBeLessThanOrEqual(170);
      expect(text, text).not.toMatch(/\bRules?\s+\d/i);
      expect(text.endsWith('.'), text).toBe(true);
    }
  });

  it('CI really runs the steps the list points to', () => {
    const ci = read('.github/workflows/ci.yml') ?? '';
    for (const step of ['npm run typecheck', 'npm run lint', 'npm run test:coverage', 'pytest', 'mypy src']) {
      expect(ci, step).toContain(step);
    }
    // An audit that cannot fail the job would make the "Packages" claims untrue.
    expect(ci).not.toMatch(/audit[^\n]*\|\|\s*true/);
  });
});
