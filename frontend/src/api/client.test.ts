import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import {
  ApiError,
  SIGNED_OUT_MESSAGE,
  UNREACHABLE_MESSAGE,
  api,
  configureAuth,
  isNotFound,
  isUnreachable,
  withParams,
} from './client';

const SERVER_ERROR_MESSAGE = 'Something went wrong on the server. Try again.';
const SIGN_IN_SERVICE_DOWN = "Can't reach the sign-in service. Try again.";
const TOKEN = 'token-1';
const FRESH_TOKEN = 'token-2';

async function failure(request: Promise<unknown>): Promise<ApiError> {
  try {
    await request;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('The request did not fail');
}

describe('api client', () => {
  it('returns the JSON body and sends query params', async () => {
    server.use(
      http.get('/api/things', ({ request }) =>
        HttpResponse.json({ q: new URL(request.url).searchParams.get('q') }),
      ),
    );
    await expect(
      api('/api/things', { params: { q: 'acme', empty: '', missing: undefined } }),
    ).resolves.toEqual({ q: 'acme' });
  });

  it('turns a 422 into errors per field', async () => {
    server.use(
      http.post('/api/deals', () =>
        HttpResponse.json(
          {
            detail: [
              { loc: ['body', 'name'], msg: 'Enter a name', type: 'value_error' },
              {
                loc: ['body', 'organization_id'],
                msg: 'Choose an organization',
                type: 'value_error',
              },
            ],
          },
          { status: 422 },
        ),
      ),
    );
    const error = await failure(api('/api/deals', { method: 'POST', body: {} }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe('validation');
    expect(error.fieldErrors).toEqual({
      name: 'Enter a name',
      organization_id: 'Choose an organization',
    });
  });

  it('turns a 404 into "not found"', async () => {
    server.use(
      http.get('/api/deals/9', () =>
        HttpResponse.json({ detail: 'Deal not found' }, { status: 404 }),
      ),
    );
    const error = await failure(api('/api/deals/9'));
    expect(error.kind).toBe('not-found');
    expect(error.message).toBe('Deal not found');
  });

  it('turns a failed request into "server unreachable"', async () => {
    server.use(http.get('/api/dashboard', () => HttpResponse.error()));
    const error = await failure(api('/api/dashboard'));
    expect(error.kind).toBe('unreachable');
    expect(error.message).toBe(UNREACHABLE_MESSAGE);
  });

  it('treats a proxy error without JSON as unreachable', async () => {
    server.use(http.get('/api/dashboard', () => new HttpResponse(null, { status: 502 })));
    expect((await failure(api('/api/dashboard'))).kind).toBe('unreachable');
  });

  it('turns a 409 into a conflict with its message', async () => {
    server.use(
      http.delete('/api/activities/1', () =>
        HttpResponse.json(
          { detail: "Stage-change entries can't be edited or deleted" },
          { status: 409 },
        ),
      ),
    );
    const error = await failure(api('/api/activities/1', { method: 'DELETE' }));
    expect(error.kind).toBe('conflict');
    expect(error.message).toBe("Stage-change entries can't be edited or deleted");
  });

  it('returns nothing for a 204', async () => {
    server.use(http.delete('/api/deals/1', () => new HttpResponse(null, { status: 204 })));
    await expect(api('/api/deals/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('sends a body as JSON', async () => {
    server.use(
      http.patch('/api/deals/1', async ({ request }) =>
        HttpResponse.json({
          contentType: request.headers.get('Content-Type'),
          body: await request.json(),
        }),
      ),
    );
    await expect(api('/api/deals/1', { method: 'PATCH', body: { stage: 'won' } })).resolves.toEqual(
      { contentType: 'application/json', body: { stage: 'won' } },
    );
  });

  it('leaves the address alone when there are no params to send', () => {
    expect(withParams('/api/deals')).toBe('/api/deals');
    expect(withParams('/api/deals', { q: '', status: null })).toBe('/api/deals');
    expect(withParams('/api/deals', { page: 2, late: false })).toBe('/api/deals?page=2&late=false');
  });

  it('keeps the first message for each field, and asks to check the fields when none can be placed', async () => {
    server.use(
      http.post('/api/contacts', () =>
        HttpResponse.json(
          {
            detail: [
              { loc: ['body', 'email'], msg: 'Enter a valid email address' },
              { loc: ['body', 'email'], msg: 'Use 320 characters or fewer' },
              { loc: [], msg: 'Not tied to a field' },
              'not a detail',
            ],
          },
          { status: 422 },
        ),
      ),
      http.post('/api/deals', () => HttpResponse.json({ detail: 'Invalid' }, { status: 422 })),
    );
    const placed = await failure(api('/api/contacts', { method: 'POST', body: {} }));
    expect(placed.fieldErrors).toEqual({ email: 'Enter a valid email address' });
    expect(placed.message).toBe('Enter a valid email address');

    const unplaced = await failure(api('/api/deals', { method: 'POST', body: {} }));
    expect(unplaced.kind).toBe('validation');
    expect(unplaced.fieldErrors).toEqual({});
    expect(unplaced.message).toBe('Check the highlighted fields');
  });

  it("uses plain words for a 404 or 409 when the server doesn't give its own", async () => {
    server.use(
      http.get('/api/deals/9', () => new HttpResponse(null, { status: 404 })),
      http.patch('/api/deals/9', () =>
        HttpResponse.json({ detail: { reason: 'locked' } }, { status: 409 }),
      ),
    );
    expect((await failure(api('/api/deals/9'))).message).toBe('Not found');
    expect((await failure(api('/api/deals/9', { method: 'PATCH', body: {} }))).message).toBe(
      'That change isn’t allowed',
    );
  });

  it('turns any other error from the server into a plain message', async () => {
    server.use(
      http.get('/api/dashboard', () =>
        HttpResponse.json({ detail: 'Internal Server Error' }, { status: 500 }),
      ),
    );
    const error = await failure(api('/api/dashboard'));
    expect(error.kind).toBe('server');
    expect(error.status).toBe(500);
    expect(error.message).toBe(SERVER_ERROR_MESSAGE);
  });

  it("treats a proxy's error page, which isn't JSON, as unreachable", async () => {
    server.use(http.get('/api/dashboard', () => HttpResponse.text('Bad gateway', { status: 502 })));
    expect((await failure(api('/api/dashboard'))).kind).toBe('unreachable');
  });

  it('tells "unreachable" and "not found" apart from other failures', () => {
    const unreachable = new ApiError('unreachable', 0, UNREACHABLE_MESSAGE);
    const notFound = new ApiError('not-found', 404, 'Deal not found');
    expect([unreachable, notFound, new Error('Other')].map(isUnreachable)).toEqual([
      true,
      false,
      false,
    ]);
    expect([unreachable, notFound, new Error('Other')].map(isNotFound)).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('lets a cancelled request stay cancelled, rather than calling the server unreachable', async () => {
    // Under jsdom, Node's fetch throws Node's DOMException, not the page's, so a real abort
    // can't be told apart here. A browser has only the one.
    const cancelled = new DOMException('This operation was aborted', 'AbortError');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(cancelled);
    await expect(api('/api/contacts')).rejects.toBe(cancelled);
  });
});

/** Answers 401 unless the request carries one of the tokens the server accepts. */
function acceptOnly(...tokens: string[]) {
  const seen: (string | null)[] = [];
  server.use(
    http.get('/api/organizations', ({ request }) => {
      const header = request.headers.get('Authorization');
      seen.push(header);
      return tokens.some((token) => header === `Bearer ${token}`)
        ? HttpResponse.json({ ok: true })
        : HttpResponse.json({ detail: SIGNED_OUT_MESSAGE }, { status: 401 });
    }),
  );
  return seen;
}

describe('api client with a session', () => {
  it('sends the token on every request, and none when signed out', async () => {
    const seen = acceptOnly(TOKEN);
    await expect(api('/api/organizations')).rejects.toMatchObject({ kind: 'signed-out' });

    configureAuth({ getToken: async () => TOKEN, onUnauthorized: vi.fn() });
    await api('/api/organizations');
    await api('/api/organizations');
    expect(seen).toEqual([null, `Bearer ${TOKEN}`, `Bearer ${TOKEN}`]);
  });

  it('after a 401, retries once with a fresh token and carries on', async () => {
    const seen = acceptOnly(FRESH_TOKEN);
    const onUnauthorized = vi.fn();
    const getToken = vi.fn(async ({ refresh = false } = {}) => (refresh ? FRESH_TOKEN : TOKEN));
    configureAuth({ getToken, onUnauthorized });

    await expect(api('/api/organizations')).resolves.toEqual({ ok: true });
    expect(seen).toEqual([`Bearer ${TOKEN}`, `Bearer ${FRESH_TOKEN}`]);
    expect(getToken).toHaveBeenLastCalledWith({ refresh: true });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('signs out once when the fresh token is refused too, without trying again', async () => {
    const seen = acceptOnly();
    const onUnauthorized = vi.fn();
    configureAuth({
      getToken: async ({ refresh = false } = {}) => (refresh ? FRESH_TOKEN : TOKEN),
      onUnauthorized,
    });

    const error = await failure(api('/api/organizations'));
    expect(error.kind).toBe('signed-out');
    expect(error.status).toBe(401);
    expect(error.message).toBe(SIGNED_OUT_MESSAGE);
    expect(seen).toHaveLength(2);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("signs out without a second request when the session can't renew its token", async () => {
    const seen = acceptOnly();
    const onUnauthorized = vi.fn();
    configureAuth({ getToken: async () => TOKEN, onUnauthorized });

    expect((await failure(api('/api/organizations'))).kind).toBe('signed-out');
    expect(seen).toHaveLength(1);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("shows the token check's 503 with its own message, and keeps the session", async () => {
    server.use(
      http.get('/api/dashboard', () =>
        HttpResponse.json({ detail: SIGN_IN_SERVICE_DOWN }, { status: 503 }),
      ),
    );
    const onUnauthorized = vi.fn();
    configureAuth({ getToken: async () => TOKEN, onUnauthorized });

    const error = await failure(api('/api/dashboard'));
    expect(error.kind).toBe('unreachable');
    expect(error.status).toBe(503);
    expect(error.message).toBe(SIGN_IN_SERVICE_DOWN);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('asks to check the connection when the server is out of reach', () => {
    expect(UNREACHABLE_MESSAGE).toBe(
      "Can't reach the Accountable server. Check your connection, then try again.",
    );
  });
});
