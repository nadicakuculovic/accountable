import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { ALEX } from './fixtures';
import { SignOutContext } from './signOut';
import { UserMenu } from './UserMenu';

function renderMenu(signOut = vi.fn(async () => {})) {
  const result = renderWithProviders(
    <SignOutContext value={signOut}>
      <UserMenu />
    </SignOutContext>,
  );
  return { ...result, signOut };
}

describe('UserMenu', () => {
  it("is a button with the person's initials, labelled with their name", async () => {
    renderMenu();
    const button = await screen.findByRole('button', { name: ALEX.name });
    expect(button).toHaveTextContent(/^AR$/);
    expect(button).toHaveAttribute('aria-haspopup', 'menu');
  });

  it('opens on the name, the email, the theme choice and Sign out', async () => {
    const { user } = renderMenu();
    await user.click(await screen.findByRole('button', { name: ALEX.name }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText(ALEX.name)).toBeInTheDocument();
    expect(within(menu).getByText(ALEX.email)).toBeInTheDocument();
    expect(within(menu).getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('shows the email once, with one initial, when the name is the email', async () => {
    const email = 'sam@example.com';
    server.use(http.get('/api/me', () => HttpResponse.json({ id: 'x', name: email, email })));
    const { user } = renderMenu();
    const button = await screen.findByRole('button', { name: email });
    expect(button).toHaveTextContent(/^S$/);
    await user.click(button);
    expect(within(await screen.findByRole('menu')).getAllByText(email)).toHaveLength(1);
  });

  it('signs out from its Sign out item', async () => {
    const { user, signOut } = renderMenu();
    await user.click(await screen.findByRole('button', { name: ALEX.name }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it('shows nothing until it knows who is signed in', () => {
    renderMenu();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
