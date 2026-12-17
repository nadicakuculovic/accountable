import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { ApiError, UNREACHABLE_MESSAGE } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { JORDAN, LOCAL_CONFIG } from './fixtures';
import {
  SignInError,
  type PasswordCredentials,
  type Session,
  type TeammateCredentials,
} from './session';
import { SignInScreen } from './SignInScreen';

const WRONG = 'Wrong email or password.';

function fakeSession<Credentials>(
  signIn: (credentials: Credentials) => Promise<void> = async () => {},
): Session<Credentials> & { signIn: ReturnType<typeof vi.fn> } {
  return {
    isSignedIn: () => false,
    getToken: async () => null,
    signIn: vi.fn(signIn),
    signOut: async () => {},
    onChange: () => () => {},
  };
}

function renderPasswordSignIn(session = fakeSession<PasswordCredentials>()) {
  const rendered = renderWithProviders(<SignInScreen started={{ mode: 'supabase', session }} />);
  return { ...rendered, session };
}

function renderTeammateSignIn(session = fakeSession<TeammateCredentials>()) {
  const rendered = renderWithProviders(
    <SignInScreen started={{ mode: 'local', teammates: LOCAL_CONFIG.teammates, session }} />,
  );
  return { ...rendered, session };
}

const signInButton = () => screen.getByRole('button', { name: 'Sign in' });

/** Pastes rather than types: typing a key at a time is slow, and the form reads only the value. */
async function fill(
  user: ReturnType<typeof renderPasswordSignIn>['user'],
  label: string,
  text: string,
) {
  await user.click(screen.getByLabelText(label));
  await user.paste(text);
}

describe('SignInScreen with an email and password', () => {
  it('shows the name, its line, the form and who to ask for an account', () => {
    renderPasswordSignIn();
    expect(screen.getByText('Accountable')).toBeInTheDocument();
    expect(screen.getByText("The team's customers and sales, in one place.")).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(signInButton()).toBeEnabled();
    expect(
      screen.getByText('No account? Ask whoever runs Accountable to add you.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Sign in as')).not.toBeInTheDocument();
  });

  it('asks for the email and the password before trying', async () => {
    const { user, session } = renderPasswordSignIn();
    await user.click(signInButton());
    expect(screen.getByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(session.signIn).not.toHaveBeenCalled();
  });

  it('signs in with the trimmed email, with "Sign in" disabled meanwhile', async () => {
    let finish = () => {};
    const session = fakeSession<PasswordCredentials>(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    const { user } = renderPasswordSignIn(session);
    await fill(user, 'Email', '  sam@example.com ');
    await fill(user, 'Password', 'secret words');
    await user.click(signInButton());

    expect(session.signIn).toHaveBeenCalledWith({
      email: 'sam@example.com',
      password: 'secret words',
    });
    expect(signInButton()).toBeDisabled();
    finish();
    await vi.waitFor(() => expect(signInButton()).toBeEnabled());
  });

  it('says why a sign-in was turned down, and lets you try again', async () => {
    const session = fakeSession<PasswordCredentials>(async () => {
      throw new SignInError(WRONG);
    });
    const { user } = renderPasswordSignIn(session);
    await fill(user, 'Email', 'sam@example.com');
    await fill(user, 'Password', 'wrong');
    await user.click(signInButton());

    expect(await screen.findByRole('alert')).toHaveTextContent(WRONG);
    expect(signInButton()).toBeEnabled();
  });

  it('keeps an unexpected failure in plain words', async () => {
    const session = fakeSession<PasswordCredentials>(async () => {
      throw new TypeError('Failed to fetch');
    });
    const { user } = renderPasswordSignIn(session);
    await fill(user, 'Email', 'sam@example.com');
    await fill(user, 'Password', 'secret words');
    await user.click(signInButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('That didn’t work. Try again.');
  });
});

describe('SignInScreen on the local copy', () => {
  it('offers each made-up teammate, with their initials, in place of the form', () => {
    renderTeammateSignIn();
    const group = within(screen.getByRole('group', { name: 'Sign in as' }));
    expect(group.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'ARAlex Rivera',
      'JLJordan Lee',
      'PNPriya Natarajan',
    ]);
    expect(group.getByRole('button', { name: 'Jordan Lee' })).toBeEnabled();
    expect(
      screen.getByText('Local copy with sample data. No password needed.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    expect(screen.queryByText(/No account\?/)).not.toBeInTheDocument();
  });

  it('signs in as the teammate chosen', async () => {
    const { user, session } = renderTeammateSignIn();
    await user.click(screen.getByRole('button', { name: 'Jordan Lee' }));
    expect(session.signIn).toHaveBeenCalledWith({ teammateId: JORDAN.id });
  });

  it("says so when the server can't be reached", async () => {
    const session = fakeSession<TeammateCredentials>(async () => {
      throw new ApiError('unreachable', 0, UNREACHABLE_MESSAGE);
    });
    const { user } = renderTeammateSignIn(session);
    await user.click(screen.getByRole('button', { name: 'Jordan Lee' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(UNREACHABLE_MESSAGE);
  });
});
