import { describe, expect, it } from 'vitest';
import { ApiError } from '../api/client';
import {
  changedFields,
  maxLength,
  optionalEmail,
  requiredName,
  serverFieldErrors,
  textOrNull,
} from './forms';

const NAME_LIMIT = 200;
const NOTES_LIMIT = 5000;

describe('requiredName', () => {
  it('asks for a name when there is none, or only spaces', () => {
    expect(requiredName('')).toBe('Enter a name');
    expect(requiredName('   ')).toBe('Enter a name');
  });

  it('accepts up to 200 characters, not counting spaces around them', () => {
    expect(requiredName(` ${'a'.repeat(NAME_LIMIT)} `)).toBeNull();
    expect(requiredName('a'.repeat(NAME_LIMIT + 1))).toBe('Use 200 characters or fewer');
  });
});

describe('maxLength', () => {
  it('names the limit with a thousands separator', () => {
    const notes = maxLength(NOTES_LIMIT);
    expect(notes('a'.repeat(NOTES_LIMIT))).toBeNull();
    expect(notes('a'.repeat(NOTES_LIMIT + 1))).toBe('Use 5,000 characters or fewer');
  });
});

describe('optionalEmail', () => {
  it('accepts an empty email, or one that looks like an address', () => {
    expect(optionalEmail('')).toBeNull();
    expect(optionalEmail(' maya@northwind.test ')).toBeNull();
  });

  it('rejects text that does not look like an address', () => {
    expect(optionalEmail('maya@northwind')).toBe('Enter a valid email address');
    expect(optionalEmail('maya chen@northwind.test')).toBe('Enter a valid email address');
  });
});

describe('textOrNull', () => {
  it('trims text, and sends empty text as null', () => {
    expect(textOrNull('  Logistics ')).toBe('Logistics');
    expect(textOrNull('   ')).toBeNull();
  });
});

describe('changedFields', () => {
  type DealFields = { name: string; value: number; close_date: string | null };

  it('keeps only the fields that differ from before', () => {
    const saved: DealFields = { name: 'Dock scheduling', value: 30000, close_date: '2026-12-20' };
    const edited: DealFields = { name: 'Dock scheduling', value: 31300, close_date: null };
    expect(changedFields(edited, saved)).toEqual({ value: 31300, close_date: null });
  });

  it('is empty when nothing changed', () => {
    expect(changedFields({ name: 'Acme' }, { name: 'Acme' })).toEqual({});
  });
});

describe('serverFieldErrors', () => {
  it("returns a validation error's messages per field", () => {
    const error = new ApiError('validation', 422, 'Enter a name', { name: 'Enter a name' });
    expect(serverFieldErrors(error)).toEqual({ name: 'Enter a name' });
  });

  it('returns null when there is nothing to show under a field', () => {
    expect(serverFieldErrors(new ApiError('validation', 422, 'Check the fields'))).toBeNull();
    expect(serverFieldErrors(new ApiError('conflict', 409, 'Not allowed'))).toBeNull();
    expect(serverFieldErrors(new Error('Network down'))).toBeNull();
  });
});
