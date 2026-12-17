import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { ApiError } from '../../api/client';
import { server } from '../../test/server';
import { JORDAN, LOCAL_CONFIG, SUPABASE_CONFIG, standInTokenFor } from './fixtures';
import { startSession } from './session';
import { STAND_IN_SESSION_KEY, createStandInSession } from './standInSession';

// Records whether supabase-js is ever loaded, and stands in for it when it is.
const supabaseLoaded = vi.hoisted(() => vi.fn());
vi.mock('@supabase/supabase-js', () => {
  supabaseLoaded();
  const auth = {
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  };
  return { createClient: () => ({ auth }) };
});

/** What another tab's sign-in or sign-out looks like from this one. */
function anotherTabChanges(token: string | null) {
  if (token === null) localStorage.removeItem(STAND_IN_SESSION_KEY);
  else localStorage.setItem(STAND_IN_SESSION_KEY, token);
  window.dispatchEvent(new StorageEvent('storage', { key: STAND_IN_SESSION_KEY }));
}

describe('startSession', () => {
  // This runs first, before any test in this file loads supabase-js.
  it('starts the stand-in in local mode, without loading supabase-js', async () => {
    const started = await startSession(LOCAL_CONFIG);
    expect(started.mode).toBe('local');
    expect(started.mode === 'local' && started.teammates).toEqual(LOCAL_CONFIG.teammates);
    expect(started.session.isSignedIn()).toBe(false);
    expect(supabaseLoaded).not.toHaveBeenCalled();
  });

  it('starts a Supabase session in Supabase mode', async () => {
    const started = await startSession(SUPABASE_CONFIG);
    expect(started.mode).toBe('supabase');
    expect(started.session.isSignedIn()).toBe(false);
    expect(supabaseLoaded).toHaveBeenCalledTimes(1);
  });
});

describe('the stand-in session', () => {
  it('signs in as a teammate and keeps their token', async () => {
    const session = createStandInSession();
    const listener = vi.fn();
    session.onChange(listener);
    expect(await session.getToken()).toBeNull();

    await session.signIn({ teammateId: JORDAN.id });
    expect(session.isSignedIn()).toBe(true);
    expect(await session.getToken()).toBe(standInTokenFor(JORDAN.id));
    expect(localStorage.getItem(STAND_IN_SESSION_KEY)).toBe(standInTokenFor(JORDAN.id));
    expect(listener).toHaveBeenCalledTimes(1);
    // A new page in the same browser starts signed in.
    expect(createStandInSession().isSignedIn()).toBe(true);
  });

  it('passes on a failed sign-in, and stays signed out', async () => {
    server.use(http.post('/api/auth/stand-in', () => HttpResponse.error()));
    const session = createStandInSession();
    await expect(session.signIn({ teammateId: JORDAN.id })).rejects.toBeInstanceOf(ApiError);
    expect(session.isSignedIn()).toBe(false);
  });

  it('ends the session on sign-out', async () => {
    const session = createStandInSession();
    await session.signIn({ teammateId: JORDAN.id });
    const listener = vi.fn();
    session.onChange(listener);

    await session.signOut();
    expect(session.isSignedIn()).toBe(false);
    expect(await session.getToken()).toBeNull();
    expect(localStorage.getItem(STAND_IN_SESSION_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('follows another tab signing out, and stops when asked', async () => {
    const session = createStandInSession();
    await session.signIn({ teammateId: JORDAN.id });
    const listener = vi.fn();
    const stop = session.onChange(listener);

    anotherTabChanges(null);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(session.isSignedIn()).toBe(false);

    // Other keys, such as the theme, aren't the session's business.
    window.dispatchEvent(new StorageEvent('storage', { key: 'accountable-color-scheme' }));
    expect(listener).toHaveBeenCalledTimes(1);

    stop();
    anotherTabChanges(standInTokenFor(JORDAN.id));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(session.isSignedIn()).toBe(true);
  });

  it('follows another tab clearing the whole storage', () => {
    localStorage.setItem(STAND_IN_SESSION_KEY, standInTokenFor(JORDAN.id));
    const session = createStandInSession();
    const listener = vi.fn();
    session.onChange(listener);

    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(session.isSignedIn()).toBe(false);
  });
});
