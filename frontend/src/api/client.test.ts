import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../test/server';
import { ApiError, UNREACHABLE_MESSAGE, api } from './client';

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
    server.use(http.get('/api/things', ({ request }) => HttpResponse.json({ q: new URL(request.url).searchParams.get('q') })));
    await expect(api('/api/things', { params: { q: 'acme', empty: '', missing: undefined } })).resolves.toEqual({ q: 'acme' });
  });

  it('turns a 422 into errors per field', async () => {
    server.use(
      http.post('/api/deals', () =>
        HttpResponse.json(
          {
            detail: [
              { loc: ['body', 'name'], msg: 'Enter a name', type: 'value_error' },
              { loc: ['body', 'organization_id'], msg: 'Choose an organization', type: 'value_error' },
            ],
          },
          { status: 422 },
        ),
      ),
    );
    const error = await failure(api('/api/deals', { method: 'POST', body: {} }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.kind).toBe('validation');
    expect(error.fieldErrors).toEqual({ name: 'Enter a name', organization_id: 'Choose an organization' });
  });

  it('turns a 404 into "not found"', async () => {
    server.use(http.get('/api/deals/9', () => HttpResponse.json({ detail: 'Deal not found' }, { status: 404 })));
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
    server.use(http.delete('/api/activities/1', () => HttpResponse.json({ detail: "Stage-change entries can't be edited or deleted" }, { status: 409 })));
    const error = await failure(api('/api/activities/1', { method: 'DELETE' }));
    expect(error.kind).toBe('conflict');
    expect(error.message).toBe("Stage-change entries can't be edited or deleted");
  });

  it('returns nothing for a 204', async () => {
    server.use(http.delete('/api/deals/1', () => new HttpResponse(null, { status: 204 })));
    await expect(api('/api/deals/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});
