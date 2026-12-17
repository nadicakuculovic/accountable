import { http, HttpResponse } from 'msw';
import { ALEX, LOCAL_CONFIG, standInTokenFor } from '../features/auth/fixtures';

// Default handlers: the local copy's sign-in, with Alex Rivera signed in. Tests add their own
// with server.use().
export const handlers = [
  http.get('/api/health', () => HttpResponse.json({ status: 'ok' })),
  http.get('/api/auth/config', () => HttpResponse.json(LOCAL_CONFIG)),
  http.post('/api/auth/stand-in', async ({ request }) => {
    const { user_id } = (await request.json()) as { user_id: string };
    return HttpResponse.json({ access_token: standInTokenFor(user_id) });
  }),
  http.get('/api/me', () => HttpResponse.json(ALEX)),
];
