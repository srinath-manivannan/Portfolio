import { z } from 'zod';

// Zod normally speeds up object checks by building functions with `new Function`. The site's
// Content-Security-Policy forbids that (no eval), and even the probe Zod runs to find out is
// reported as a violation. This switch makes Zod use its plain interpreter and never probe.
z.config({ jitless: true });

/** Role tracks a visitor can pick in the contact form. */
export const ROLE_TRACKS = [
  'AI Engineer / LLM Dev',
  'AI Full-Stack Engineer',
  'Forward Deployed Engineer (FDE)',
  'MERN / Backend Engineer',
  'Frontend Engineer',
  'Freelance / Advisory',
] as const;

export type RoleTrack = (typeof ROLE_TRACKS)[number];

/**
 * Upper limits are the same numbers as the backend model
 * (backend/src/app/features/contact/schemas.py), so the form never sends what the API rejects.
 */
export const INQUIRY_LIMITS = { name: 100, email: 160, company: 120, message: 2000 } as const;

/**
 * Contact form rules. Spaces around a value are removed before it is checked,
 * so " a@b.com " is accepted and stored as "a@b.com".
 */
export const inquirySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: 'Please enter your name.' })
    .max(INQUIRY_LIMITS.name, { error: `Name can be at most ${INQUIRY_LIMITS.name} characters.` }),
  email: z
    .string()
    .trim()
    .max(INQUIRY_LIMITS.email, { error: 'Please enter a valid email address.' })
    .pipe(z.email({ error: 'Please enter a valid email address.' })),
  company: z
    .string()
    .trim()
    .max(INQUIRY_LIMITS.company, {
      error: `Company can be at most ${INQUIRY_LIMITS.company} characters.`,
    })
    .optional(),
  roleTrack: z.enum(ROLE_TRACKS, { error: 'Please choose a role from the list.' }),
  message: z
    .string()
    .trim()
    .min(10, { error: 'Please include at least 10 characters.' })
    .max(INQUIRY_LIMITS.message, {
      error: `Message can be at most ${INQUIRY_LIMITS.message} characters.`,
    }),
});

export type Inquiry = z.infer<typeof inquirySchema>;

/** First problem in plain words, or null when the form is valid. */
export function firstInquiryError(input: unknown): string | null {
  const parsed = inquirySchema.safeParse(input);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? 'Invalid inquiry fields.');
}
