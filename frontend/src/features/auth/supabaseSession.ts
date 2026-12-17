import type { AuthError } from '@supabase/supabase-js';
import { SignInError, type PasswordCredentials, type Session } from './session';

/** supabase-js keeps its session under this key, apart from the stand-in's. */
export const SUPABASE_SESSION_KEY = 'accountable-supabase-session';

export const WRONG_CREDENTIALS_MESSAGE = 'Wrong email or password.';
export const SIGN_IN_SERVICE_UNREACHABLE_MESSAGE =
  "Can't reach the sign-in service. Check your internet connection, then try again.";

/** Supabase Auth answers 400 when it turns the email and password down. */
const CREDENTIALS_REFUSED = 400;

function messageFor(error: AuthError): string {
  return error.status === CREDENTIALS_REFUSED
    ? WRONG_CREDENTIALS_MESSAGE
    : SIGN_IN_SERVICE_UNREACHABLE_MESSAGE;
}

/**
 * The team's session, through Supabase Auth. supabase-js signs in, keeps the session in local
 * storage, renews its token and follows other tabs. It's used for Auth only: the data goes
 * through Accountable's API.
 */
export async function createSupabaseSession(
  url: string,
  publishableKey: string,
): Promise<Session<PasswordCredentials>> {
  const { createClient } = await import('@supabase/supabase-js');
  const { auth } = createClient(url, publishableKey, {
    auth: {
      storageKey: SUPABASE_SESSION_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });

  let signedIn = (await auth.getSession()).data.session !== null;
  auth.onAuthStateChange((_event, session) => {
    signedIn = session !== null;
  });

  return {
    isSignedIn: () => signedIn,
    async getToken({ refresh = false } = {}) {
      const { data } = refresh ? await auth.refreshSession() : await auth.getSession();
      return data.session?.access_token ?? null;
    },
    async signIn({ email, password }) {
      const { error } = await auth.signInWithPassword({ email, password });
      if (error) throw new SignInError(messageFor(error));
    },
    async signOut() {
      // Only this browser's session: the person stays signed in on their other devices.
      await auth.signOut({ scope: 'local' });
    },
    onChange(listener) {
      const { data } = auth.onAuthStateChange(() => listener());
      return () => data.subscription.unsubscribe();
    },
  };
}
