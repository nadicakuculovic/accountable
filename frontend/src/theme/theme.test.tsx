import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  Button,
  DEFAULT_THEME,
  MantineProvider,
  Pagination,
  Switch,
  TextInput,
  mergeMantineTheme,
} from '@mantine/core';
import { cssVariablesResolver, theme } from './theme';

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

describe('theme switch (spec 3.7)', () => {
  function renderSwitch(checked: boolean) {
    renderInTheme(<Switch label="Dark mode" checked={checked} onChange={() => {}} />);
    const track = screen.getByRole('switch').nextElementSibling as HTMLElement;
    const thumb = track.querySelector('.mantine-Switch-thumb') as HTMLElement;
    return { track: cssVarsOf(track), thumb: cssVarsOf(thumb) };
  }

  it('is a Slate track with a white thumb when off', () => {
    const { track, thumb } = renderSwitch(false);
    expect(track('--switch-bg')).toBe('var(--ink-soft)');
    expect(thumb('--switch-thumb-bg')).toBe('var(--white)');
  });

  it('is a Sea Green track with a Midnight thumb when on, like the primary button', () => {
    const { track, thumb } = renderSwitch(true);
    expect(track('--switch-bg')).toBe('var(--sea-green)');
    expect(thumb('--switch-thumb-bg')).toBe('var(--midnight)');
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
