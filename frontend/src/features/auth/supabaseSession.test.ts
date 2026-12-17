import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../test/server';
import { SUPABASE_CONFIG } from './fixtures';
import { SignInError } from './session';
import {
  SIGN_IN_SERVICE_UNREACHABLE_MESSAGE,
  SUPABASE_SESSION_KEY,
  WRONG_CREDENTIALS_MESSAGE,
  createSupabaseSession,
} from './supabaseSession';

const AUTH = `${SUPABASE_CONFIG.supabase_url}/auth/v1`;
const EMAIL = 'sam.taylor@example.com';
const PASSWORD = 'correct horse';
const HOUR_IN_SECONDS = 3600;
// One expiry for the whole file, so the same label always makes the same token, even when a
// test runs across a second's boundary.
const EXPIRES_AT = Math.floor(Date.now() / 1000) + HOUR_IN_SECONDS;

/** A token shaped like Supabase's, made up for the test and never signed. */
function madeUpToken(label: string): string {
  const part = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
  return [
    part({ alg: 'ES256', typ: 'JWT' }),
    part({ sub: label, aud: 'authenticated', exp: EXPIRES_AT }),
    'x',
  ].join('.');
}

function sessionBody(label: string) {
  return {
    access_token: madeUpToken(label),
    token_type: 'bearer',
    expires_in: HOUR_IN_SECONDS,
    expires_at: EXPIRES_AT,
    refresh_token: `refresh-${label}`,
    user: {
      id: '7d1c5c56-0000-4000-8000-000000000009',
      aud: 'authenticated',
      role: 'authenticated',
      email: EMAIL,
      app_metadata: {},
      user_metadata: { display_name: 'Sam Taylor' },
      created_at: '2026-12-01T09:00:00Z',
    },
  };
}

/** Supabase Auth's sign-in and renewal, accepting only EMAIL and PASSWORD. */
function supabaseAuth() {
  server.use(
    http.post(`${AUTH}/token`, async ({ request }) => {
      const grant = new URL(request.url).searchParams.get('grant_type');
      const body = (await request.json()) as Record<string, string>;
      if (grant === 'refresh_token') return HttpResponse.json(sessionBody('renewed'));
      if (body.email === EMAIL && body.password === PASSWORD) {
        return HttpResponse.json(sessionBody('first'));
      }
      return HttpResponse.json(
        { code: 'invalid_credentials', message: 'Invalid login credentials' },
        { status: 400 },
      );
    }),
    http.post(`${AUTH}/logout`, () => new HttpResponse(null, { status: 204 })),
  );
}

const start = () =>
  createSupabaseSession(SUPABASE_CONFIG.supabase_url, SUPABASE_CONFIG.supabase_publishable_key);

async function signInError(signingIn: Promise<void>): Promise<SignInError> {
  try {
    await signingIn;
  } catch (error) {
    if (error instanceof SignInError) return error;
    throw error;
  }
  throw new Error('The sign-in did not fail');
}

describe('the Supabase session', () => {
  // Loading supabase-js the first time takes longer than a test should.
  beforeAll(() => import('@supabase/supabase-js'));

  beforeEach(() => {
    // Node has a BroadcastChannel, so each test's client would hear the others'.
    vi.stubGlobal('BroadcastChannel', undefined);
    // Each test makes its own client, and supabase-js warns about more than one per page.
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    supabaseAuth();
  });

  it('signs in with an email and password, and keeps the session under its own key', async () => {
    const session = await start();
    const listener = vi.fn();
    session.onChange(listener);
    expect(session.isSignedIn()).toBe(false);
    expect(await session.getToken()).toBeNull();

    await session.signIn({ email: EMAIL, password: PASSWORD });
    expect(session.isSignedIn()).toBe(true);
    expect(await session.getToken()).toBe(madeUpToken('first'));
    expect(localStorage.getItem(SUPABASE_SESSION_KEY)).toContain(madeUpToken('first'));
    expect(listener).toHaveBeenCalled();
  });

  it('says "Wrong email or password." when Supabase turns them down', async () => {
    const session = await start();
    const error = await signInError(session.signIn({ email: EMAIL, password: 'wrong' }));
    expect(error.message).toBe(WRONG_CREDENTIALS_MESSAGE);
    expect(session.isSignedIn()).toBe(false);
  });

  it("says it can't reach the sign-in service when Supabase is out of reach", async () => {
    server.use(http.post(`${AUTH}/token`, () => HttpResponse.error()));
    const session = await start();
    const error = await signInError(session.signIn({ email: EMAIL, password: PASSWORD }));
    expect(error.message).toBe(SIGN_IN_SERVICE_UNREACHABLE_MESSAGE);
  });

  it('gives a renewed token when asked for a fresh one', async () => {
    const session = await start();
    await session.signIn({ email: EMAIL, password: PASSWORD });
    expect(await session.getToken({ refresh: true })).toBe(madeUpToken('renewed'));
  });

  it('ends the session on sign-out, and starts signed in from a saved one', async () => {
    const first = await start();
    await first.signIn({ email: EMAIL, password: PASSWORD });
    expect((await start()).isSignedIn()).toBe(true);

    const listener = vi.fn();
    const stop = first.onChange(listener);
    await first.signOut();
    expect(first.isSignedIn()).toBe(false);
    expect(await first.getToken()).toBeNull();
    expect(localStorage.getItem(SUPABASE_SESSION_KEY)).toBeNull();
    expect(listener).toHaveBeenCalled();
    stop();
  });

  it.each([
    ['is out of reach', () => HttpResponse.error()],
    ['answers with an error', () => HttpResponse.json({ message: 'Oops' }, { status: 500 })],
  ])('still ends the session in this browser when Supabase %s', async (_case, answer) => {
    server.use(http.post(`${AUTH}/logout`, answer));
    const session = await start();
    await session.signIn({ email: EMAIL, password: PASSWORD });
    const listener = vi.fn();
    session.onChange(listener);

    await session.signOut();
    expect(session.isSignedIn()).toBe(false);
    expect(await session.getToken()).toBeNull();
    expect(localStorage.getItem(SUPABASE_SESSION_KEY)).toBeNull();
    // So the app shows the sign-in screen.
    expect(listener).toHaveBeenCalled();
  });
});
