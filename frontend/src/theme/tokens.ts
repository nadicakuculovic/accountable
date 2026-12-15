/**
 * Every color token's value (spec 3.6 and 3.7). `cssVariablesResolver` in theme.ts sets
 * them as CSS variables, and every other file uses them by name, such as `var(--ink)`.
 */

export type Tokens = Record<`--${string}`, string>;

/** Where the chosen mode is saved. index.html's inline script reads the same key. */
export const COLOR_SCHEME_KEY = 'accountable-color-scheme';

/** The same in both modes: the brand's fills, the colors used on them, and the fonts. */
export const SHARED_TOKENS = {
  '--sea-green': '#06D6A0',
  '--marigold': '#FFC145',
  '--coral': '#F78C6B',
  '--cerulean': '#118AB2',
  '--raspberry': '#EF476F',
  '--slate': '#5A7882',
  '--midnight': '#073B4C',
  '--sea-mist': '#CDD8DB',
  '--white': '#FFFFFF',
  /** Behind a board column's "Add deal" button on hover, over the stage's fill. */
  '--column-wash': 'rgba(255, 255, 255, 0.25)',

  '--sans': "'Instrument Sans', system-ui, sans-serif",
  '--serif': "'Instrument Serif', Georgia, serif",
  '--mono': "'JetBrains Mono', ui-monospace, monospace",
} satisfies Tokens;

export const LIGHT_TOKENS = {
  // Surfaces
  '--page': '#F0F4F5',
  '--panel': '#FFFFFF',
  /** Dialogs, menus, dropdowns, date pickers and messages. */
  '--raised': '#FFFFFF',
  '--hover': '#F5F8F9',
  '--grid': '#E3EAEC',
  /** The secondary button's edge. */
  '--edge': '#D5DFE2',
  '--shadow': 'rgba(7, 59, 76, 0.18)',

  // Ink
  '--ink': '#073B4C',
  /** Placeholders, checkbox edges and the switch's off track. */
  '--ink-soft': '#5A7882',
  '--focus': '#118AB2',

  // Each color's shade for small text, and its tint for badge backgrounds.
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
  /** The Delete item in a menu: Mantine's step 6 of the danger red. */
  '--delete-ink': '#A92449',

  // The fill that marks something out: the current section, the current page in a
  // table's paging and the Expected revenue tile.
  '--mark': '#073B4C',
  '--on-mark': '#CDD8DB',
  '--on-mark-strong': '#FFFFFF',
  '--mark-icon': '#06D6A0',

  // Charts
  '--chart-line': '#057A5C',
  /** The band behind a hovered bar. */
  '--chart-cursor': 'rgba(7, 59, 76, 0.05)',
  /** The band's faint edge: Recharts' own default gray. */
  '--chart-cursor-edge': '#CCCCCC',
  /** The revenue chart's crosshair. */
  '--chart-crosshair': '#5A7882',
} satisfies Tokens;

/** The brand's dark surfaces and Sea Mist ink. Spec 3.7, "Dark mode", has each contrast. */
export const DARK_TOKENS = {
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

  // Each tint is the color's fill at 20% over black.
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

  // Midnight fills become Sea Mist, with Midnight on them.
  '--mark': '#CDD8DB',
  '--on-mark': '#073B4C',
  '--on-mark-strong': '#073B4C',
  '--mark-icon': '#057A5C',

  '--chart-line': '#06D6A0',
  '--chart-cursor': 'rgba(205, 216, 219, 0.08)',
  '--chart-cursor-edge': '#1F3C47',
  '--chart-crosshair': '#9AAEB4',
} satisfies Tokens;
