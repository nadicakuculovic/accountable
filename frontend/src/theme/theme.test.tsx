import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  ActionIcon,
  Button,
  DEFAULT_THEME,
  MantineProvider,
  Pagination,
  SegmentedControl,
  TextInput,
  mergeMantineTheme,
} from '@mantine/core';
import { INITIALS_VARIANT, THEME_CHOICE_VARIANT, cssVariablesResolver, theme } from './theme';
import { DARK_TOKENS, LIGHT_TOKENS } from './tokens';

const MIDNIGHT = '#073B4C';

function renderInTheme(ui: ReactNode) {
  render(
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} env="test">
      {ui}
    </MantineProvider>,
  );
}

/** Reads the CSS variables Mantine set on an element's style. */
function cssVarsOf(element: HTMLElement) {
  return (name: string) => element.style.getPropertyValue(name);
}

function renderButton(button: ReactNode) {
  renderInTheme(button);
  return cssVarsOf(screen.getByRole('button'));
}

describe('theme buttons (spec 3.7)', () => {
  it('make the primary button Sea Green with Midnight text, 38 px high with 14 px text', () => {
    const cssVar = renderButton(<Button>Add deal</Button>);
    expect(theme.primaryColor).toBe('seaGreen');
    expect(cssVar('--button-color')).toBe(MIDNIGHT);
    expect(cssVar('--button-height')).toBe('38px');
    expect(cssVar('--button-fz')).toBe('14px');
    expect(cssVar('--button-padding-x')).toBe('16px');
  });

  it('make the secondary button a panel with ink text and an edge, in both modes', () => {
    const cssVar = renderButton(<Button variant="default">Cancel</Button>);
    expect(cssVar('--button-bg')).toBe('var(--panel)');
    expect(cssVar('--button-hover')).toBe('var(--hover)');
    expect(cssVar('--button-color')).toBe('var(--ink)');
    expect(cssVar('--button-bd')).toBe('1px solid var(--edge)');
  });

  it('make the Delete button danger red with white text', () => {
    const cssVar = renderButton(<Button color="danger">Delete</Button>);
    expect(cssVar('--button-bg')).toBe('var(--mantine-color-danger-filled)');
    expect(cssVar('--button-color')).toBe('var(--mantine-color-white)');
    expect(theme.colors?.danger?.[theme.primaryShade as number]).toBe('#BE2A52');
  });

  it("keep Mantine's own measurements for a button of another size", () => {
    const cssVar = renderButton(<Button size="lg">Add deal</Button>);
    expect(cssVar('--button-height')).toBe('var(--button-height-lg)');
    expect(cssVar('--button-color')).toBe(MIDNIGHT);
  });
});

describe('theme paging (spec 3.7)', () => {
  it('fills the current page with the mark tokens: Midnight in light mode, Sea Mist in dark', () => {
    renderInTheme(<Pagination total={3} value={2} onChange={() => {}} />);
    const root = screen.getByRole('button', { name: '2' }).closest('.mantine-Pagination-root');
    const cssVar = cssVarsOf(root as HTMLElement);
    expect(cssVar('--pagination-active-bg')).toBe('var(--mark)');
    expect(cssVar('--pagination-active-color')).toBe('var(--on-mark-strong)');
  });
});

describe('the theme choice (look.md, "Controls")', () => {
  it('is a track in the page color, with the chosen theme a pill in the mark color', () => {
    renderInTheme(
      <SegmentedControl
        aria-label="Theme"
        variant={THEME_CHOICE_VARIANT}
        data={['Light', 'Dark', 'System']}
        value="Dark"
      />,
    );
    const track = screen.getByRole('radiogroup', { name: 'Theme' });
    expect(track.style.backgroundColor).toBe('var(--page)');
    const cssVar = cssVarsOf(track);
    expect(cssVar('--sc-color')).toBe('var(--mark)');
    expect(cssVar('--sc-label-color')).toBe('var(--on-mark)');
    expect(cssVar('--sc-radius')).toBe('var(--mantine-radius-xl)');
  });

  it('leaves the other segmented controls, such as the status filter, as Mantine draws them', () => {
    renderInTheme(<SegmentedControl aria-label="Status" data={['All', 'Lead']} value="All" />);
    const filter = screen.getByRole('radiogroup', { name: 'Status' });
    expect(filter.style.backgroundColor).toBe('');
    expect(cssVarsOf(filter)('--sc-color')).toBe('');
    expect(cssVarsOf(filter)('--sc-label-color')).toBe('');
    expect(cssVarsOf(filter)('--sc-radius')).not.toBe('var(--mantine-radius-xl)');
  });

  it("puts the other themes in each mode's secondary ink, through Mantine's own label colors", () => {
    // Mantine draws an unchosen segment in gray-7 in light mode and dark-1 in dark mode.
    expect(theme.colors?.gray?.[7]).toBe(LIGHT_TOKENS['--slate-ink']);
    expect(theme.colors?.dark?.[1]).toBe(DARK_TOKENS['--slate-ink']);
  });
});

describe('the initials button (look.md, "Controls")', () => {
  it('is a 38 px circle in the mark color, with 14 px semibold initials', () => {
    renderInTheme(
      <ActionIcon variant={INITIALS_VARIANT} aria-label="Alex Rivera">
        AR
      </ActionIcon>,
    );
    const button = screen.getByRole('button', { name: 'Alex Rivera' });
    const cssVar = cssVarsOf(button);
    expect(cssVar('--ai-size')).toBe('38px');
    expect(cssVar('--ai-radius')).toBe('50%');
    expect(cssVar('--ai-bg')).toBe('var(--mark)');
    expect(cssVar('--ai-color')).toBe('var(--on-mark)');
    expect(button.style.fontSize).toBe('14px');
    expect(button.style.fontWeight).toBe('600');
  });

  it('leaves the other action icons as Mantine draws them', () => {
    renderInTheme(<ActionIcon variant="subtle" aria-label="Delete" />);
    const button = screen.getByRole('button', { name: 'Delete' });
    expect(cssVarsOf(button)('--ai-bg')).not.toBe('var(--mark)');
    expect(button.style.fontWeight).toBe('');
  });
});

describe('theme inputs (spec 3.7)', () => {
  it('fills every input with the panel color, so it is black in dark mode', () => {
    renderInTheme(<TextInput label="Name" />);
    const wrapper = screen.getByRole('textbox').parentElement as HTMLElement;
    expect(cssVarsOf(wrapper)('--input-bg')).toBe('var(--panel)');
  });
});

describe("Mantine's own colors (spec 3.7)", () => {
  const resolved = cssVariablesResolver(mergeMantineTheme(DEFAULT_THEME, theme));

  it('come from the tokens in both modes', () => {
    for (const mode of [resolved.light, resolved.dark]) {
      expect(mode['--mantine-color-body']).toBe('var(--raised)');
      expect(mode['--mantine-color-text']).toBe('var(--ink)');
      expect(mode['--mantine-color-default']).toBe('var(--panel)');
    }
  });

  it("keep Mantine's light reds, and use Raspberry's lighter shade for small red marks in dark", () => {
    expect(resolved.light['--mantine-color-danger-light-color']).toBeUndefined();
    expect(resolved.light['--mantine-color-red-6']).toBeUndefined();
    expect(resolved.dark['--mantine-color-danger-light-color']).toBe('var(--raspberry-ink)');
    expect(resolved.dark['--mantine-color-red-6']).toBe('var(--raspberry-ink)');
    expect(resolved.dark['--mantine-color-default-border']).toBe('var(--edge)');
  });
});
