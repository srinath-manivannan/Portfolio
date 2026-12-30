/**
 * What the site enforces, where each rule is set and which test proves it.
 *
 * Every entry names a rule file and a test file in this repository, with a piece of text that
 * must be found in each (`proof` in the rule file, `test` in the test file).
 * `tests/unit/securityChecks.test.ts` opens both files for every entry and fails when a file
 * or its text is gone. So this list cannot drift into claims that nothing checks.
 * Add an entry only together with the test that proves it.
 */
export type CheckArea =
  | 'Pages'
  | 'Accessibility'
  | 'API'
  | 'Contact form'
  | 'Owner login'
  | 'Honest demos'
  | 'Code'
  | 'Packages';

export const CHECK_AREAS: CheckArea[] = [
  'Pages',
  'Accessibility',
  'API',
  'Contact form',
  'Owner login',
  'Honest demos',
  'Code',
  'Packages',
];

export interface SecurityCheck {
  id: string;
  area: CheckArea;
  /** The rule, in one plain sentence. */
  claim: string;
  /** File where the rule is set (path from the repository root). */
  enforcedIn: string;
  /** Text in that file that sets the rule. */
  proof: string;
  /** Test or CI file that fails when the rule is broken. */
  checkedBy: string;
  /** Name of the test (or CI step) in that file. */
  test: string;
}

export const SECURITY_CHECKS: SecurityCheck[] = [
  {
    id: 'page-csp',
    area: 'Pages',
    claim: 'Scripts run only from this site. Inline scripts and eval are blocked.',
    enforcedIn: 'frontend/security-headers.json',
    proof: "script-src 'self' 'wasm-unsafe-eval' 'sha256-",
    checkedBy: 'frontend/tests/e2e/page-security.spec.ts',
    test: 'the policy is enforced: an injected inline script does not run',
  },
  {
    id: 'page-one-inline-script',
    area: 'Pages',
    claim:
      'One fixed inline line is allowed, by its SHA-256 hash: it decides, before anything is drawn, whether the ready-made home page is shown. Any change to it is refused.',
    enforcedIn: 'frontend/scripts/prerender-lib.mjs',
    proof: 'export const GATE_SCRIPT',
    checkedBy: 'frontend/tests/unit/prerender.test.ts',
    test: 'the page security policy lists exactly this script by its hash, and no other',
  },
  {
    id: 'page-csp-all-routes',
    area: 'Pages',
    claim: 'No page of the site breaks its own security policy, the 3D stage included.',
    enforcedIn: 'frontend/security-headers.json',
    proof: 'Content-Security-Policy',
    checkedBy: 'frontend/tests/e2e/page-security.spec.ts',
    test: 'no page breaks the Content-Security-Policy, including the 3D stage',
  },
  {
    id: 'page-headers-one-source',
    area: 'Pages',
    claim: 'Vercel, the Docker server and the test server send the same security headers.',
    enforcedIn: 'vercel.json',
    proof: 'Content-Security-Policy',
    checkedBy: 'frontend/tests/unit/securityHeaders.test.ts',
    test: 'vercel.json sends exactly the headers in security-headers.json to every page',
  },
  {
    id: 'no-browser-storage',
    area: 'Pages',
    claim: 'The site keeps nothing in localStorage, sessionStorage or IndexedDB.',
    enforcedIn: 'frontend/eslint.config.js',
    proof: 'no-restricted-globals',
    checkedBy: 'frontend/tests/e2e/page-security.spec.ts',
    test: 'a full visit leaves nothing in browser storage',
  },
  {
    id: 'missing-file-404',
    area: 'Pages',
    claim: 'A missing build file is answered with 404, never with the page.',
    enforcedIn: 'frontend/server.mjs',
    proof: 'resolveInside',
    checkedBy: 'frontend/tests/unit/staticServer.test.ts',
    test: 'answers 404, not the page, for a missing file',
  },
  {
    id: 'one-request-queue',
    area: 'Pages',
    claim: 'The page sends one API request at a time and shares identical reads.',
    enforcedIn: 'frontend/src/shared/api/requestQueue.ts',
    proof: 'class SingleRequestQueue',
    checkedBy: 'frontend/src/shared/api/requestQueue.test.ts',
    test: 'enforces strictly one active request at a time and releases slot on completion',
  },
  {
    id: 'a11y-wcag',
    area: 'Accessibility',
    claim: 'Every page passes the axe-core rules for WCAG 2.2 levels A and AA, in light, dark and phone layouts.',
    enforcedIn: 'frontend/tests/e2e/accessibility.spec.ts',
    proof: "const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];",
    checkedBy: 'frontend/tests/e2e/accessibility.spec.ts',
    test: 'has no WCAG A or AA violation',
  },
  {
    id: 'a11y-contrast',
    area: 'Accessibility',
    claim: 'Text and button labels have a contrast of at least 4.5 to 1 in both colour modes.',
    enforcedIn: 'frontend/src/shared/theme/theme.ts',
    proof: 'export const PRIMARY_BUTTON',
    checkedBy: 'frontend/src/shared/theme/themeContrast.test.ts',
    test: 'every text colour is at least 4.5:1 on its background',
  },
  {
    id: 'a11y-phone-width',
    area: 'Accessibility',
    claim: 'No page is wider than a 360 px phone screen.',
    enforcedIn: 'frontend/tests/e2e/phone-layout.spec.ts',
    proof: 'for (const width of [360, 390])',
    checkedBy: 'frontend/tests/e2e/phone-layout.spec.ts',
    test: 'no page is wider than a',
  },
  {
    id: 'a11y-phone-diagrams',
    area: 'Accessibility',
    claim: 'On a phone the system diagrams turn top to bottom, so they fit and their text stays readable.',
    enforcedIn: 'frontend/src/features/systems/archGeometry.ts',
    proof: 'export function layoutDiagram',
    checkedBy: 'frontend/tests/e2e/phone-layout.spec.ts',
    test: 'architecture diagrams run top to bottom, fit the screen and keep readable text',
  },
  {
    id: 'a11y-less-motion',
    area: 'Accessibility',
    claim: 'A visitor who asked their device for less motion or less data gets no 3D scene unless they ask for it.',
    enforcedIn: 'frontend/src/three/quality/deviceTier.ts',
    proof: 'if (!hints.webgl || hints.reducedMotion || hints.saveData) {',
    checkedBy: 'frontend/src/three/quality/deviceTier.test.ts',
    test: 'shows a picture only when the visitor asked for less motion or data, or WebGL is missing',
  },
  {
    id: 'a11y-one-heading',
    area: 'Accessibility',
    claim: 'Every page has exactly one main heading, its own title and its own address.',
    enforcedIn: 'frontend/src/shared/components/PageHeader.tsx',
    proof: 'component="h1"',
    checkedBy: 'frontend/src/shared/components/PageHeader.test.tsx',
    test: 'has exactly one main heading with a label above it',
  },

  {
    id: 'api-validation',
    area: 'API',
    claim: 'Every request body is validated. Unknown fields are rejected.',
    enforcedIn: 'backend/src/app/features/search/schemas.py',
    proof: 'extra="forbid"',
    checkedBy: 'backend/tests/test_security.py',
    test: 'test_strict_schema_rejects_extra_fields',
  },
  {
    id: 'api-rate-limit',
    area: 'API',
    claim: 'Requests are limited per visitor address. A burst gets HTTP 429.',
    enforcedIn: 'backend/src/app/core/security.py',
    proof: 'class SlidingWindowRateLimiter',
    checkedBy: 'backend/tests/test_hardening.py',
    test: 'test_rate_limit_counts_each_visitor_separately_behind_a_proxy',
  },
  {
    id: 'api-forged-address',
    area: 'API',
    claim: 'A forged forwarding header cannot dodge the rate limit.',
    enforcedIn: 'backend/src/app/core/client_ip.py',
    proof: 'trust_proxy_headers',
    checkedBy: 'backend/tests/test_hardening.py',
    test: 'test_without_a_trusted_proxy_a_forged_header_cannot_dodge_the_limit',
  },
  {
    id: 'api-body-cap',
    area: 'API',
    claim: 'A request body over the size cap is refused, also when it arrives in chunks.',
    enforcedIn: 'backend/src/app/main.py',
    proof: 'max_body_size',
    checkedBy: 'backend/tests/test_hardening.py',
    test: 'test_chunked_oversized_body_without_content_length_is_refused',
  },
  {
    id: 'api-refused-upload',
    area: 'API',
    claim: 'A refused upload is read and thrown away only within fixed size and time limits. It is never parsed.',
    enforcedIn: 'backend/src/app/core/security.py',
    proof: 'async def _discard_body',
    checkedBy: 'backend/tests/test_body_drain.py',
    test: 'test_a_slow_upload_cannot_hold_the_server',
  },
  {
    id: 'api-no-echo',
    area: 'API',
    claim: 'Error replies never repeat what the caller sent.',
    enforcedIn: 'backend/src/app/main.py',
    proof: 'safe_validation_details',
    checkedBy: 'backend/tests/test_hardening.py',
    test: 'test_validation_errors_do_not_echo_what_the_caller_sent',
  },
  {
    id: 'api-log-scrub',
    area: 'API',
    claim: 'API keys are scrubbed from the server log.',
    enforcedIn: 'backend/src/app/core/security.py',
    proof: 'REDACTED',
    checkedBy: 'backend/tests/test_hardening.py',
    test: 'test_email_api_keys_are_scrubbed_from_logs',
  },
  {
    id: 'api-cors',
    area: 'API',
    claim: 'Pages on other websites cannot read the API (CORS allowlist).',
    enforcedIn: 'backend/src/app/main.py',
    proof: 'CORSMiddleware',
    checkedBy: 'backend/tests/test_security.py',
    test: 'test_cors_blocks_unapproved_origin',
  },
  {
    id: 'api-docs-off',
    area: 'API',
    claim: 'The API documentation pages are switched off on the public site.',
    enforcedIn: 'backend/src/app/main.py',
    proof: 'docs_url',
    checkedBy: 'backend/tests/test_hardening.py',
    test: 'test_api_docs_are_off_in_production_and_on_vercel',
  },
  {
    id: 'contact-honest',
    area: 'Contact form',
    claim: 'The form says "delivered" only when the email provider accepted the message.',
    enforcedIn: 'backend/src/app/features/contact/routes.py',
    proof: 'CONTACT_DELIVERY_NOT_CONFIGURED',
    checkedBy: 'backend/tests/test_contact.py',
    test: 'test_without_an_email_key_the_route_refuses_instead_of_pretending',
  },
  {
    id: 'contact-log-privacy',
    area: 'Contact form',
    claim: 'The server log never holds the sender or the text of a message.',
    enforcedIn: 'backend/src/app/features/contact/routes.py',
    proof: 'receipt=%s',
    checkedBy: 'backend/tests/test_contact.py',
    test: 'test_the_log_never_holds_the_sender_or_the_message',
  },
  {
    id: 'contact-limit',
    area: 'Contact form',
    claim: 'Messages are limited per visitor address.',
    enforcedIn: 'backend/src/app/features/contact/routes.py',
    proof: 'CONTACT_RATE_LIMITED',
    checkedBy: 'backend/tests/test_contact.py',
    test: 'test_inquiries_are_limited_per_address',
  },
  {
    id: 'contact-honeypot',
    area: 'Contact form',
    claim: 'A bot that fills the hidden field sends nothing.',
    enforcedIn: 'backend/src/app/features/contact/schemas.py',
    proof: 'website',
    checkedBy: 'backend/tests/test_contact.py',
    test: 'test_a_bot_that_fills_the_hidden_field_sends_nothing',
  },
  {
    id: 'owner-cookie',
    area: 'Owner login',
    claim: 'The owner session is an HttpOnly, SameSite=Strict cookie. Page scripts cannot read it.',
    enforcedIn: 'backend/src/app/features/admin/routes.py',
    proof: 'samesite="strict"',
    checkedBy: 'backend/tests/test_admin.py',
    test: 'test_session_cookie_flags',
  },
  {
    id: 'owner-cookie-signed',
    area: 'Owner login',
    claim: 'A forged or changed session cookie is refused.',
    enforcedIn: 'backend/src/app/features/admin/auth.py',
    proof: 'hmac.new',
    checkedBy: 'backend/tests/test_admin.py',
    test: 'test_a_tampered_cookie_payload_is_refused',
  },
  {
    id: 'owner-lockout',
    area: 'Owner login',
    claim: 'Five wrong passwords lock that address out for five minutes.',
    enforcedIn: 'backend/src/app/features/admin/auth.py',
    proof: '_max_failures = 5',
    checkedBy: 'backend/tests/test_admin.py',
    test: 'test_admin_lockout_after_repeated_failures',
  },
  {
    id: 'owner-csrf',
    area: 'Owner login',
    claim: 'Every change needs the signed session and a CSRF header.',
    enforcedIn: 'backend/src/app/features/admin/auth.py',
    proof: 'def require_csrf_header',
    checkedBy: 'backend/tests/test_admin.py',
    test: 'test_admin_login_csrf_crud_and_logout_flow',
  },
  {
    id: 'owner-links',
    area: 'Owner login',
    claim: 'A link the owner saves must be https. Script and data links are refused.',
    enforcedIn: 'backend/src/app/features/admin/schemas.py',
    proof: 'HttpsUrl',
    checkedBy: 'backend/tests/test_admin.py',
    test: 'test_public_links_must_be_https',
  },
  {
    id: 'engine-parity',
    area: 'Honest demos',
    claim: 'The demo engines in the browser give the same answers as the backend engines.',
    enforcedIn: 'tools/demo_data/export_demo_data.py',
    proof: 'def build_files',
    checkedBy: 'frontend/src/shared/demo/demoParity.test.ts',
    test: 'demo engines match the backend',
  },
  {
    id: 'demo-data-sync',
    area: 'Honest demos',
    claim: 'The data shown without a backend is the backend\'s own data. A stale copy fails the tests.',
    enforcedIn: 'tools/demo_data/export_demo_data.py',
    proof: '--check',
    checkedBy: 'backend/tests/test_demo_data_sync.py',
    test: 'test_generated_browser_data_is_up_to_date',
  },
  {
    id: 'measured-timings',
    area: 'Honest demos',
    claim: 'Every time shown in a demo is read from the clock on that request. None is typed in.',
    enforcedIn: 'frontend/src/shared/demo/pyNumbers.ts',
    proof: 'export function msSince',
    checkedBy: 'frontend/src/shared/demo/measuredTimings.test.ts',
    test: 'a stopped clock gives 0 ms everywhere',
  },
  {
    id: 'ts-strict',
    area: 'Code',
    claim: 'TypeScript runs in strict mode.',
    enforcedIn: 'frontend/tsconfig.app.json',
    proof: '"strict": true',
    checkedBy: '.github/workflows/ci.yml',
    test: 'npm run typecheck',
  },
  {
    id: 'no-any',
    area: 'Code',
    claim: 'The `any` type is a lint error.',
    enforcedIn: 'frontend/eslint.config.js',
    proof: "'@typescript-eslint/no-explicit-any': 'error'",
    checkedBy: '.github/workflows/ci.yml',
    test: 'npm run lint',
  },
  {
    id: 'py-strict',
    area: 'Code',
    claim: 'The Python code passes mypy in strict mode.',
    enforcedIn: 'backend/pyproject.toml',
    proof: 'strict = true',
    checkedBy: '.github/workflows/ci.yml',
    test: 'mypy',
  },
  {
    id: 'file-length',
    area: 'Code',
    claim: 'No source file is longer than 500 lines.',
    enforcedIn: 'frontend/tests/unit/projectRules.test.ts',
    proof: 'MAX_LINES = 500',
    checkedBy: 'frontend/tests/unit/projectRules.test.ts',
    test: 'no source file is longer than 500 lines',
  },
  {
    id: 'frontend-coverage',
    area: 'Code',
    claim: 'Tests must keep covering at least 95% of the front-end lines, or the build fails.',
    enforcedIn: 'frontend/vitest.config.ts',
    proof: 'thresholds: { statements: 94, branches: 85, functions: 91, lines: 95 }',
    checkedBy: '.github/workflows/ci.yml',
    test: 'npm run test:coverage',
  },
  {
    id: 'backend-coverage',
    area: 'Code',
    claim: 'Tests must keep covering at least 94% of the Python code, or the build fails.',
    enforcedIn: '.github/workflows/ci.yml',
    proof: '--cov-fail-under=94',
    checkedBy: '.github/workflows/ci.yml',
    test: 'Run pytest suite with coverage',
  },
  {
    id: 'audit-gate',
    area: 'Packages',
    claim: 'A known high or critical vulnerability in any package fails the build.',
    enforcedIn: '.github/workflows/ci.yml',
    proof: 'npm audit --audit-level=high',
    checkedBy: '.github/workflows/ci.yml',
    test: 'pip-audit',
  },
  {
    id: 'pinned-python',
    area: 'Packages',
    claim: 'Every Python package the server runs on is pinned to one exact version.',
    enforcedIn: 'requirements.txt',
    proof: 'fastapi==',
    checkedBy: 'backend/tests/test_runtime_requirements.py',
    test: 'test_every_runtime_package_is_pinned_to_one_version',
  },
];

/** Things a reader should know that no test can make go away. */
export const KNOWN_LIMITS: string[] = [
  'Styles may be written into the page at run time (the policy allows inline styles). The UI library needs this. Scripts get one exception only: the fixed line listed above.',
  'WebAssembly may be compiled, because the 3D model decoder needs it. Text-to-code eval stays blocked.',
  'The rate limit and the login lockout are counted in the memory of each server instance. With several instances, each keeps its own count.',
  'Signing out cannot cancel a copied session cookie on another server instance. A session ends by itself after its time limit.',
  'On Vercel the owner\'s edits are kept in temporary storage and are lost when the server instance is replaced.',
  'The accessibility checks are automatic. No one has tested the site with a screen reader or with users who rely on one.',
  'No outside party has audited this site. Every check here is a test in the repository.',
];
