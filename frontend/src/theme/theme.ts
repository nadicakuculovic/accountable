import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Input,
  Modal,
  Pagination,
  SegmentedControl,
  Select,
  TextInput,
  createTheme,
  localStorageColorSchemeManager,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';
import { COLOR_SCHEME_KEY, DARK_TOKENS, LIGHT_TOKENS, SHARED_TOKENS } from './tokens';

// Every tuple keeps the brand fill at index 5, which is the primary shade,
// so `color="seaGreen"` on a filled component gives exactly the brand color.
const seaGreen: MantineColorsTuple = [
  '#E1FAF4',
  '#C3F5E8',
  '#9CEFDA',
  '#6BE7C8',
  '#38DEB4',
  '#06D6A0',
  '#05C995',
  '#05A87D',
  '#057A5C',
  '#03583F',
];
const marigold: MantineColorsTuple = [
  '#FFF8E9',
  '#FFEFCC',
  '#FFE3A3',
  '#FFD679',
  '#FFCB5C',
  '#FFC145',
  '#F0B030',
  '#C88B12',
  '#8A5A00',
  '#5E3D00',
];
const coral: MantineColorsTuple = [
  '#FEF1ED',
  '#FDE0D7',
  '#FBC9B9',
  '#FAB199',
  '#F89E81',
  '#F78C6B',
  '#E8785A',
  '#CC6748',
  '#A65A3C',
  '#7A3F28',
];
const cerulean: MantineColorsTuple = [
  '#E2F1F6',
  '#C4E3EE',
  '#97CEE0',
  '#64B6D1',
  '#349DC0',
  '#118AB2',
  '#0F7DA2',
  '#0D7699',
  '#0B6F90',
  '#074F67',
];
const raspberry: MantineColorsTuple = [
  '#FDE9EE',
  '#FBD0DA',
  '#F8A9BB',
  '#F5809C',
  '#F26385',
  '#EF476F',
  '#DD3A62',
  '#CF3159',
  '#BE2A52',
  '#8C1D3B',
];
const danger: MantineColorsTuple = [
  '#FDE9EE',
  '#FBD0DA',
  '#F8A9BB',
  '#F5809C',
  '#D83A62',
  '#BE2A52',
  '#A92449',
  '#961F40',
  '#7F1A36',
  '#661429',
];
const midnight: MantineColorsTuple = [
  '#E6EEF0',
  '#CDD8DB',
  '#A8BCC2',
  '#7F9CA5',
  '#557A86',
  '#073B4C',
  '#063445',
  '#052D3B',
  '#042532',
  '#031C26',
];
const slate: MantineColorsTuple = [
  '#EBEFF0',
  '#D9E1E4',
  '#BFCDD1',
  '#A2B6BC',
  '#7E98A0',
  '#5A7882',
  '#4F6E78',
  '#45626B',
  '#3A545C',
  '#2C4047',
];
// Mantine uses gray-7 for secondary text in light mode (segmented controls,
// for one), so it is Slate ink, which has 4.9:1 on the page background.
const gray: MantineColorsTuple = [
  '#F5F8F9',
  '#F0F4F5',
  '#E3EAEC',
  '#D5DFE2',
  '#C3CFD3',
  '#9AAEB4',
  '#7D9299',
  '#4F6E78',
  '#3A545C',
  '#073B4C',
];
// Mantine draws its dark mode from this list. Its steps, by what Mantine uses them for:
// 0 text; 1 to 3 secondary text and placeholders; 4 and 5 edges, and hovers on Midnight;
// 6 dropdowns, menus, date pickers and messages, which are Midnight; 7 and 8 hovers in
// dropdowns, on the dark page's color; 9 black.
const dark: MantineColorsTuple = [
  DARK_TOKENS['--ink'],
  DARK_TOKENS['--ink-soft'],
  DARK_TOKENS['--ink-soft'],
  DARK_TOKENS['--ink-soft'],
  DARK_TOKENS['--edge'],
  DARK_TOKENS['--edge'],
  DARK_TOKENS['--raised'],
  DARK_TOKENS['--page'],
  DARK_TOKENS['--page'],
  DARK_TOKENS['--panel'],
];

// Text on the bright fills is Midnight in both modes.
const midnightInk = SHARED_TOKENS['--midnight'];

/**
 * Mantine's own colors, by the job each token does. Mantine sets these per color scheme,
 * on a selector that outranks a plain :root rule, so they're set here.
 */
const mantineColors = {
  '--mantine-color-body': 'var(--raised)',
  '--mantine-color-text': 'var(--ink)',
  '--mantine-color-dimmed': 'var(--slate-ink)',
  '--mantine-color-placeholder': 'var(--ink-soft)',
  '--mantine-color-anchor': 'var(--cerulean-ink)',
  '--mantine-color-error': 'var(--raspberry-ink)',
  '--mantine-color-default': 'var(--panel)',
  '--mantine-color-default-hover': 'var(--hover)',
  '--mantine-color-default-color': 'var(--ink)',
};
// Light mode keeps Mantine's own values for these.
const mantineDarkColors = {
  // Its gray-4 in light mode, a little darker than --edge.
  '--mantine-color-default-border': 'var(--edge)',
  // The Delete icons in tables. Mantine would draw them a pale pink in dark mode; this
  // keeps them red, in Raspberry's lighter shade.
  '--mantine-color-danger-light-color': 'var(--raspberry-ink)',
  // The date pickers' weekend days, in Mantine's own red: 3.7:1 on Midnight. Raspberry's
  // lighter shade has 4.9:1.
  '--mantine-color-red-6': 'var(--raspberry-ink)',
};

/** The tokens from tokens.ts, for the mode on the page's root element. */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: SHARED_TOKENS,
  light: { ...LIGHT_TOKENS, ...mantineColors },
  dark: { ...DARK_TOKENS, ...mantineColors, ...mantineDarkColors },
});
const brightFills = new Set(['seaGreen', 'marigold', 'coral']);

/** The SegmentedControl variant for the theme choice in the user menu. */
export const THEME_CHOICE_VARIANT = 'theme-choice';

/** The ActionIcon variant for the initials button in the top bar. */
export const INITIALS_VARIANT = 'initials';
// The height of a button.
const INITIALS_BUTTON_SIZE = '38px';

export const theme = createTheme({
  autoContrast: false,
  primaryColor: 'seaGreen',
  primaryShade: 5,
  black: midnightInk,
  white: SHARED_TOKENS['--white'],
  colors: { seaGreen, marigold, coral, cerulean, raspberry, danger, midnight, slate, gray, dark },
  fontFamily: "'Instrument Sans', system-ui, sans-serif",
  fontFamilyMonospace: "'JetBrains Mono', ui-monospace, monospace",
  headings: {
    fontFamily: "'Instrument Sans', system-ui, sans-serif",
    fontWeight: '700',
  },
  fontSizes: { xs: '12px', sm: '13px', md: '14px', lg: '16px', xl: '18px' },
  defaultRadius: 10,
  radius: { xs: '6px', sm: '8px', md: '10px', lg: '14px', xl: '20px' },
  focusRing: 'auto',
  cursorType: 'pointer',
  components: {
    Button: Button.extend({
      defaultProps: { radius: 10 },
      vars: (_theme, props) => {
        const color = props.color ?? 'seaGreen';
        const variant = props.variant ?? 'filled';
        // The usual size matches the mockup's button: 38px high, 14px text, 16px each side.
        const size =
          (props.size ?? 'sm') === 'sm'
            ? { '--button-height': '38px', '--button-fz': '14px', '--button-padding-x': '16px' }
            : {};
        if (variant === 'filled' && brightFills.has(color)) {
          return { root: { ...size, '--button-color': midnightInk } };
        }
        if (variant === 'default') {
          return {
            root: {
              ...size,
              '--button-bg': 'var(--panel)',
              '--button-hover': 'var(--hover)',
              '--button-color': 'var(--ink)',
              '--button-bd': '1px solid var(--edge)',
            },
          };
        }
        return { root: size };
      },
    }),
    Badge: Badge.extend({
      defaultProps: { radius: 'xl', variant: 'light' },
    }),
    Modal: Modal.extend({
      defaultProps: {
        radius: 20,
        padding: 24,
        centered: true,
        overlayProps: { backgroundOpacity: 0.35 },
      },
    }),
    // Every input is a panel: white in light mode, black in dark mode, where Mantine
    // would draw it Midnight.
    Input: Input.extend({ styles: { wrapper: { '--input-bg': 'var(--panel)' } } }),
    TextInput: TextInput.extend({ defaultProps: { radius: 10 } }),
    Select: Select.extend({ defaultProps: { radius: 10 } }),
    Checkbox: Checkbox.extend({
      defaultProps: { radius: 5, color: 'seaGreen', iconColor: midnightInk },
      // 18px, as in the mockup.
      vars: () => ({ root: { '--checkbox-size': '18px' } }),
    }),
    Pagination: Pagination.extend({
      defaultProps: { radius: 10 },
      vars: () => ({
        root: {
          '--pagination-active-bg': 'var(--mark)',
          '--pagination-active-color': 'var(--on-mark-strong)',
        },
      }),
    }),
    // `variant="theme-choice"`: the theme choice in the user menu, a track in the page color
    // with the chosen theme a pill in the mark color, like the current section in the sidebar.
    // Mantine's own color for the others is already the secondary ink of each mode (gray-7 and
    // dark-1, above). Other segmented controls, such as the status filter, keep Mantine's look.
    SegmentedControl: SegmentedControl.extend({
      vars: (_theme, { variant }) =>
        variant === THEME_CHOICE_VARIANT
          ? {
              root: {
                '--sc-color': 'var(--mark)',
                '--sc-label-color': 'var(--on-mark)',
                '--sc-radius': 'var(--mantine-radius-xl)',
              },
            }
          : { root: {} },
      styles: (_theme, { variant }) =>
        variant === THEME_CHOICE_VARIANT ? { root: { backgroundColor: 'var(--page)' } } : {},
    }),
    // `variant="initials"`: the round button with your initials, as high as a button, filled
    // with the mark color. Other action icons keep Mantine's own look.
    ActionIcon: ActionIcon.extend({
      vars: (_theme, { variant }) =>
        variant === INITIALS_VARIANT
          ? {
              root: {
                '--ai-size': INITIALS_BUTTON_SIZE,
                '--ai-radius': '50%',
                '--ai-bg': 'var(--mark)',
                '--ai-hover': 'var(--mark)',
                '--ai-color': 'var(--on-mark)',
                '--ai-hover-color': 'var(--on-mark)',
                '--ai-bd': 'none',
              },
            }
          : { root: {} },
      styles: (_theme, { variant }) =>
        variant === INITIALS_VARIANT ? { root: { fontSize: '14px', fontWeight: 600 } } : {},
    }),
  },
});

/** Saves the chosen mode in the browser, under the key index.html's inline script reads. */
export const colorSchemeManager = localStorageColorSchemeManager({ key: COLOR_SCHEME_KEY });
