// @vitest-environment node
/**
 * Project rules that are easy to state and easy to break by accident.
 * Each one is checked on every source file in the repository.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const MAX_LINES = 500;
const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.css', '.py']);
const SKIPPED_FOLDERS = new Set([
  'node_modules',
  'dist',
  '.git',
  '__pycache__',
  '.venv',
  'venv',
  'playwright-report',
  'test-results',
  'coverage',
  '.vercel',
  '.mypy_cache',
  '.pytest_cache',
  '.ruff_cache',
]);

function sourceFiles(folder: string): string[] {
  const found: string[] = [];
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIPPED_FOLDERS.has(entry.name)) found.push(...sourceFiles(path.join(folder, entry.name)));
    } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      found.push(path.join(folder, entry.name));
    }
  }
  return found;
}

const files = sourceFiles(repoRoot);
const relative = (file: string): string => path.relative(repoRoot, file);

describe('project rules', () => {
  it('finds the source files', () => {
    expect(files.length).toBeGreaterThan(150);
    expect(files.map(relative)).toContain(path.join('backend', 'src', 'app', 'main.py'));
  });

  it('no source file is longer than 500 lines', () => {
    const tooLong = files
      .map((file) => ({ file: relative(file), lines: fs.readFileSync(file, 'utf8').split('\n').length }))
      .filter((entry) => entry.lines > MAX_LINES);
    expect(tooLong).toEqual([]);
  });

  it('no TypeScript file switches type checking off', () => {
    const offenders = files
      .filter((file) => /\.(ts|tsx)$/.test(file) && !file.endsWith('projectRules.test.ts'))
      .filter((file) => /@ts-nocheck|@ts-ignore/.test(fs.readFileSync(file, 'utf8')))
      .map(relative);
    expect(offenders).toEqual([]);
  });

  it('no secret-looking value is committed', () => {
    // Key shapes of the services this project can talk to. Example files use empty values.
    const secretShapes = /\b(re_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{30,}|ghp_[A-Za-z0-9]{30,})\b/;
    // Made-up values that the log-scrubbing tests feed in on purpose.
    const knownFakes = ['sk-1234567890abcdef123456'];
    const withoutFakes = (text: string): string =>
      knownFakes.reduce((rest, fake) => rest.split(fake).join(''), text);
    const offenders = files
      .filter((file) => secretShapes.test(withoutFakes(fs.readFileSync(file, 'utf8'))))
      .map(relative);
    expect(offenders).toEqual([]);
  });
});
