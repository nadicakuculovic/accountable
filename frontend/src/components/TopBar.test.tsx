import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { ALEX } from '../features/auth/fixtures';
import { SignOutContext } from '../features/auth/signOut';
import { renderWithProviders } from '../test/render';
import { TopBar } from './TopBar';

describe('TopBar', () => {
  it('holds the search box, then the button with your initials', async () => {
    const { container } = renderWithProviders(
      <SignOutContext value={async () => {}}>
        <TopBar />
      </SignOutContext>,
    );
    const search = screen.getByRole('search');
    expect(within(search).getByRole('combobox', { name: 'Search' })).toBeInTheDocument();

    const initials = await screen.findByRole('button', { name: ALEX.name });
    expect(initials).toHaveTextContent('AR');
    // The search on the left, the initials on the right.
    const bar = container.querySelector('.top-bar');
    expect(bar?.firstElementChild).toBe(search);
    expect(bar?.lastElementChild).toBe(initials);
  });
});
