import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { COLOR_SCHEME_KEY } from './tokens';

// The inline script in index.html, which sets the saved mode before the app loads.
const html = readFileSync(join(import.meta.dirname, '..', '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';

const runScript = () => new Function(script)();
const mode = () => document.documentElement.getAttribute('data-mantine-color-scheme');

describe("index.html's color scheme script", () => {
  it('reads the same key the app saves the mode under', () => {
    const keys = [...script.matchAll(/localStorage\.getItem\('([^']*)'\)/g)].map((m) => m[1]);
    expect(keys).toEqual([COLOR_SCHEME_KEY]);
  });

  it('marks the page light when nothing is saved', () => {
    runScript();
    expect(mode()).toBe('light');
  });

  it('marks the page dark when dark is saved', () => {
    localStorage.setItem(COLOR_SCHEME_KEY, 'dark');
    runScript();
    expect(mode()).toBe('dark');
  });

  it.each(['light', 'auto', 'Dark', ''])('marks the page light when "%s" is saved', (value) => {
    localStorage.setItem(COLOR_SCHEME_KEY, value);
    runScript();
    expect(mode()).toBe('light');
  });

  it('marks the page light, without throwing, when local storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Access is denied', 'SecurityError');
    });
    expect(runScript).not.toThrow();
    expect(mode()).toBe('light');
  });
});
