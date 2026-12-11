import { http, HttpResponse } from 'msw';

// Default handlers. Tests add their own with server.use().
export const handlers = [http.get('/api/health', () => HttpResponse.json({ status: 'ok' }))];
