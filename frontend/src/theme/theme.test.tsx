import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button, MantineProvider } from '@mantine/core';
import { cssVariablesResolver, theme } from './theme';

const MIDNIGHT = '#073B4C';
const WHITE = '#FFFFFF';

function renderButton(button: ReactNode) {
  render(
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} env="test">
      {button}
    </MantineProvider>,
  );
  const style = screen.getByRole('button').style;
  return (name: string) => style.getPropertyValue(name);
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

  it('make the secondary button white with Midnight text', () => {
    const cssVar = renderButton(<Button variant="default">Cancel</Button>);
    expect(cssVar('--button-bg')).toBe(WHITE);
    expect(cssVar('--button-color')).toBe(MIDNIGHT);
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
