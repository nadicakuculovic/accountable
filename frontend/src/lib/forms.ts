/** Small helpers shared by the forms. */
import { ApiError } from '../api/client';

export function requiredName(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return 'Enter a name';
  if (trimmed.length > 200) return 'Use 200 characters or fewer';
  return null;
}

export function maxLength(limit: number) {
  return (value: string) =>
    value.trim().length > limit ? `Use ${limit.toLocaleString('en-US')} characters or fewer` : null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function optionalEmail(value: string): string | null {
  const trimmed = value.trim();
  return trimmed && !EMAIL.test(trimmed) ? 'Enter a valid email address' : null;
}

/** Trimmed text, with an empty value sent as null. */
export function textOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/** Only the fields that changed, for a PATCH. */
export function changedFields<T extends Record<string, unknown>>(
  next: T,
  previous: Partial<T>,
): Partial<T> {
  const changes: Partial<T> = {};
  for (const key of Object.keys(next) as (keyof T)[]) {
    if (next[key] !== previous[key]) changes[key] = next[key];
  }
  return changes;
}

/** The field errors of a failed save, so the form shows each under its field. */
export function serverFieldErrors(error: unknown): Record<string, string> | null {
  return error instanceof ApiError &&
    error.kind === 'validation' &&
    Object.keys(error.fieldErrors).length > 0
    ? error.fieldErrors
    : null;
}
