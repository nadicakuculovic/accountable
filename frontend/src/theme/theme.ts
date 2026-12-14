import {
  Badge,
  Button,
  Checkbox,
  Modal,
  Pagination,
  Select,
  TextInput,
  createTheme,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from '@mantine/core';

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

const midnightInk = '#073B4C';

/**
 * Mantine sets these per color scheme, on a selector that outranks a plain
 * :root rule, so they're set here. Each has the contrast in 3.7 of the spec.
 */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    '--mantine-color-dimmed': '#4F6E78',
    '--mantine-color-anchor': '#0B6F90',
    '--mantine-color-placeholder': '#5A7882',
    '--mantine-color-error': '#BE2A52',
  },
  dark: {},
});
const brightFills = new Set(['seaGreen', 'marigold', 'coral']);

export const theme = createTheme({
  autoContrast: false,
  primaryColor: 'seaGreen',
  primaryShade: 5,
  black: midnightInk,
  white: '#FFFFFF',
  colors: { seaGreen, marigold, coral, cerulean, raspberry, danger, midnight, slate, gray },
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
              '--button-bg': '#FFFFFF',
              '--button-hover': '#F5F8F9',
              '--button-color': midnightInk,
              '--button-bd': '1px solid #D5DFE2',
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
    TextInput: TextInput.extend({ defaultProps: { radius: 10 } }),
    Select: Select.extend({ defaultProps: { radius: 10 } }),
    Checkbox: Checkbox.extend({
      defaultProps: { radius: 5, color: 'seaGreen', iconColor: midnightInk },
      // 18px, as in the mockup.
      vars: () => ({ root: { '--checkbox-size': '18px' } }),
    }),
    Pagination: Pagination.extend({ defaultProps: { radius: 10, color: 'midnight' } }),
  },
});
