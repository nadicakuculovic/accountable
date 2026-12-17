import { describe, expect, it } from 'vitest';
import { DARK_TOKENS, LIGHT_TOKENS, SHARED_TOKENS } from './tokens';

// Light mode's colors before dark mode was added, copied from the old :root block in
// global.css and the hex values in the components. Light mode must not change.
const LIGHT_BEFORE_DARK_MODE = {
  '--page': '#F0F4F5',
  '--panel': '#FFFFFF',
  '--raised': '#FFFFFF',
  '--hover': '#F5F8F9',
  '--grid': '#E3EAEC',
  '--edge': '#D5DFE2',
  '--shadow': 'rgba(7, 59, 76, 0.18)',
  '--ink': '#073B4C',
  '--ink-soft': '#5A7882',
  '--focus': '#118AB2',
  '--sea-green-ink': '#057A5C',
  '--sea-green-tint': '#E1FAF4',
  '--marigold-ink': '#8A5A00',
  '--marigold-tint': '#FFF8E9',
  '--coral-ink': '#A65A3C',
  '--coral-tint': '#FEF1ED',
  '--cerulean-ink': '#0B6F90',
  '--cerulean-tint': '#E2F1F6',
  '--raspberry-ink': '#BE2A52',
  '--raspberry-tint': '#FDE9EE',
  '--slate-ink': '#4F6E78',
  '--slate-tint': '#EBEFF0',
  '--delete-ink': '#A92449',
  '--mark': '#073B4C',
  '--on-mark': '#CDD8DB',
  '--on-mark-strong': '#FFFFFF',
  '--mark-icon': '#06D6A0',
  '--chart-line': '#057A5C',
  '--chart-cursor': 'rgba(7, 59, 76, 0.05)',
  '--chart-cursor-edge': '#CCCCCC',
  '--chart-crosshair': '#5A7882',
};

const BRAND = {
  '--sea-green': '#06D6A0',
  '--marigold': '#FFC145',
  '--coral': '#F78C6B',
  '--cerulean': '#118AB2',
  '--raspberry': '#EF476F',
  '--slate': '#5A7882',
  '--midnight': '#073B4C',
  '--sea-mist': '#CDD8DB',
  '--white': '#FFFFFF',
};

// Dark mode's values, from 3.7 of the spec.
const DARK_FROM_SPEC = {
  '--page': '#04232E',
  '--panel': '#000000',
  '--raised': '#073B4C',
  '--hover': '#04232E',
  '--grid': '#1F3C47',
  '--edge': '#2C4A55',
  '--shadow': 'rgba(0, 0, 0, 0.6)',
  '--ink': '#CDD8DB',
  '--ink-soft': '#9AAEB4',
  '--focus': '#64B6D1',
  '--sea-green-ink': '#6BE7C8',
  '--sea-green-tint': '#012B20',
  '--marigold-ink': '#FFD679',
  '--marigold-tint': '#33270E',
  '--coral-ink': '#FAB199',
  '--coral-tint': '#311C15',
  '--cerulean-ink': '#64B6D1',
  '--cerulean-tint': '#031C24',
  '--raspberry-ink': '#F5809C',
  '--raspberry-tint': '#300E16',
  '--slate-ink': '#9AAEB4',
  '--slate-tint': '#12181A',
  '--delete-ink': '#F5809C',
  '--mark': '#CDD8DB',
  '--on-mark': '#073B4C',
  '--on-mark-strong': '#073B4C',
  '--mark-icon': '#057A5C',
  '--chart-line': '#06D6A0',
  '--chart-cursor': 'rgba(205, 216, 219, 0.08)',
  '--chart-cursor-edge': '#1F3C47',
  '--chart-crosshair': '#9AAEB4',
};

const COLORS = ['sea-green', 'marigold', 'coral', 'cerulean', 'raspberry', 'slate'];
const AA_TEXT = 4.5;
const AA_GRAPHICS = 3;

/** WCAG 2 contrast between two #RRGGBB colors. */
function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Text in dark mode sits on black panels, the dark page and Midnight.
const DARK_SURFACES = {
  panel: DARK_TOKENS['--panel'],
  page: DARK_TOKENS['--page'],
  midnight: DARK_TOKENS['--raised'],
};

/** Each pairing whose contrast is under `minimum`, such as "--focus on page 2.9". */
function below(minimum: number, names: (keyof typeof DARK_TOKENS)[]) {
  return names.flatMap((name) =>
    Object.entries(DARK_SURFACES)
      .map(([surface, color]) => [surface, contrast(DARK_TOKENS[name], color)] as const)
      .filter(([, ratio]) => ratio < minimum)
      .map(([surface, ratio]) => `${name} on ${surface} ${ratio.toFixed(1)}`),
  );
}

describe('color tokens', () => {
  it('keep every light value as it was before dark mode', () => {
    expect(LIGHT_TOKENS).toEqual(LIGHT_BEFORE_DARK_MODE);
  });

  it('give the brand fills, Midnight, Sea Mist and white one value in both modes', () => {
    expect(SHARED_TOKENS).toMatchObject(BRAND);
    expect(SHARED_TOKENS['--column-wash']).toBe('rgba(255, 255, 255, 0.25)');
  });

  it('give every token a light value and a dark value', () => {
    expect(Object.keys(DARK_TOKENS).sort()).toEqual(Object.keys(LIGHT_TOKENS).sort());
    const shared = Object.keys(SHARED_TOKENS).filter((name) => name in LIGHT_TOKENS);
    expect(shared).toEqual([]);
  });

  it('have the dark values from 3.7 of the spec', () => {
    expect(DARK_TOKENS).toEqual(DARK_FROM_SPEC);
  });
});

describe('dark mode contrast (spec 3.7)', () => {
  it('has text at 4.5:1 or more on black, the dark page and Midnight', () => {
    // The error color under fields is Raspberry's shade.
    const inks = COLORS.map((color) => `--${color}-ink` as keyof typeof DARK_TOKENS);
    expect(below(AA_TEXT, ['--ink', '--ink-soft', '--delete-ink', ...inks])).toEqual([]);
  });

  it("has each color's shade at 4.5:1 or more on its own tint", () => {
    const short = COLORS.filter((color) => {
      const ink = DARK_TOKENS[`--${color}-ink` as keyof typeof DARK_TOKENS];
      const tint = DARK_TOKENS[`--${color}-tint` as keyof typeof DARK_TOKENS];
      return contrast(ink, tint) < AA_TEXT;
    });
    expect(short).toEqual([]);
  });

  it('has the focus ring and the chart line at 3:1 or more', () => {
    expect(below(AA_GRAPHICS, ['--focus', '--chart-line'])).toEqual([]);
  });

  it('marks things out in Sea Mist, with Midnight text and a Sea Green icon on it', () => {
    expect(contrast(DARK_TOKENS['--on-mark'], DARK_TOKENS['--mark'])).toBeGreaterThan(AA_TEXT);
    expect(contrast(DARK_TOKENS['--on-mark-strong'], DARK_TOKENS['--mark'])).toBeGreaterThan(
      AA_TEXT,
    );
    expect(contrast(DARK_TOKENS['--mark-icon'], DARK_TOKENS['--mark'])).toBeGreaterThan(
      AA_GRAPHICS,
    );
  });
});

describe('the initials button and the chosen theme (look.md, "Controls")', () => {
  it.each([
    ['light', LIGHT_TOKENS],
    ['dark', DARK_TOKENS],
  ] as const)('have their text at 4.5:1 or more on the mark color in %s mode', (_mode, tokens) => {
    expect(contrast(tokens['--on-mark'], tokens['--mark'])).toBeGreaterThan(AA_TEXT);
  });

  it('are Sea Mist on Midnight in light mode, and Midnight on Sea Mist in dark', () => {
    expect([LIGHT_TOKENS['--mark'], LIGHT_TOKENS['--on-mark']]).toEqual(['#073B4C', '#CDD8DB']);
    expect([DARK_TOKENS['--mark'], DARK_TOKENS['--on-mark']]).toEqual(['#CDD8DB', '#073B4C']);
  });
});
