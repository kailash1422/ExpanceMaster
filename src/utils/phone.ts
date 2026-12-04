/**
 * Normalizes a phone number by stripping spaces, dashes, and parentheses while keeping a leading '+'.
 */
export function normalizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasPlus ? `+${digits}` : digits;
}

/**
 * Validates that an entered phone number contains 10 to 15 digits (supports +country code or local 10-digit numbers).
 * Empty string is treated as valid when optional.
 */
export function isValidPhoneNumber(raw: string, required = false): boolean {
  const normalized = normalizePhoneNumber(raw);
  if (!normalized) return !required;
  const digits = normalized.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

/**
 * Formats a stored phone number cleanly for display (e.g., +91 98765 43210).
 */
export function formatPhoneDisplay(raw?: string): string {
  if (!raw) return '';
  const normalized = normalizePhoneNumber(raw);
  if (normalized.startsWith('+91') && normalized.length === 13) {
    return `+91 ${normalized.slice(3, 8)} ${normalized.slice(8)}`;
  }
  if (/^\d{10}$/.test(normalized)) {
    return `${normalized.slice(0, 5)} ${normalized.slice(5)}`;
  }
  return normalized;
}
