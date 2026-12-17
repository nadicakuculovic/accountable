import type { TokenOptions } from '../../api/client';
import type { AuthConfig, Teammate } from './api';
import { createStandInSession } from './standInSession';

/** One shape over both sign-ins: the stand-in's on the local copy, and Supabase's. */
export type Session<Credentials> = {
  isSignedIn: () => boolean;
  /** The token for the API, or null when signed out. */
  getToken: (options?: TokenOptions) => Promise<string | null>;
  signIn: (credentials: Credentials) => Promise<void>;
  signOut: () => Promise<void>;
  /** Calls back when this tab or another signs in or out. Returns a function that stops it. */
  onChange: (listener: () => void) => () => void;
};

export type TeammateCredentials = { teammateId: string };
export type PasswordCredentials = { email: string; password: string };

export type StartedSession =
  | { mode: 'local'; teammates: Teammate[]; session: Session<TeammateCredentials> }
  | { mode: 'supabase'; session: Session<PasswordCredentials> };

/** A sign-in that was turned down, with a message the screen shows as it is. */
export class SignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SignInError';
  }
}

/** Starts the session for the backend's mode. Supabase's library loads only in Supabase mode. */
export async function startSession(config: AuthConfig): Promise<StartedSession> {
  if (config.mode === 'local') {
    return { mode: 'local', teammates: config.teammates, session: createStandInSession() };
  }
  const { createSupabaseSession } = await import('./supabaseSession');
  const session = await createSupabaseSession(config.supabase_url, config.supabase_publishable_key);
  return { mode: 'supabase', session };
}
