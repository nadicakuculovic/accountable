/**
 * The first letters of the first and last words of a name, in capitals: Alex Rivera is AR.
 * A one-word name gives one letter, and so does an email address.
 */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const firstLetter = (word: string) => Array.from(word)[0];
  const first = firstLetter(words[0]);
  const last = words.length > 1 ? firstLetter(words[words.length - 1]) : '';
  return (first + last).toUpperCase();
}
