/**
 * Turns what the owner typed into an id made of lower-case letters, digits and single dashes:
 * "Voice Agent v2!" -> "voice-agent-v2". Empty when nothing usable was typed.
 */
export function toSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
