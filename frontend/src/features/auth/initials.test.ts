import { describe, expect, it } from 'vitest';
import { initialsOf } from './initials';

describe('initialsOf', () => {
  it('takes the first letters of the first and last words, in capitals', () => {
    expect(initialsOf('Alex Rivera')).toBe('AR');
    expect(initialsOf('priya de la natarajan')).toBe('PN');
  });

  it('gives one letter for a one-word name or an email address', () => {
    expect(initialsOf('Jordan')).toBe('J');
    expect(initialsOf('sam.taylor@example.com')).toBe('S');
  });

  it('ignores extra spaces, and gives nothing for an empty name', () => {
    expect(initialsOf('  Alex    Rivera  ')).toBe('AR');
    expect(initialsOf('   ')).toBe('');
  });
});
