import "server-only";

const DANGEROUS_PATTERNS = [
  /<!--/g,
  /-->/g,
  /<script\b/gi,
  /<\/script>/gi,
  /javascript:/gi,
  /on\w+\s*=/gi,
  /data:\s*text\/html/gi,
];

export function sanitizeText(input: string, maxLength = 500): string {
  let clean = input.trim().slice(0, maxLength);
  for (const pattern of DANGEROUS_PATTERNS) {
    clean = clean.replace(pattern, "");
  }
  return clean;
}

export function sanitizeEmail(input: string): string {
  return input.trim().toLowerCase().slice(0, 254);
}

export function sanitizeCurrency(input: number): number {
  return Math.round(input);
}

export function isValidUUID(input: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input);
}
