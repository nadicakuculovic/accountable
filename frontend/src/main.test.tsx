import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { saveSession } from './test/render';
// The app's modules load with this file, as every test file loads what it tests, so the test
// times the app starting rather than its modules loading.
import './App';

// A page that asks for no data, so the test is about starting, not a page's first render.
// AuthGate.test.tsx and client.test.ts check the token goes on every request.
const ADDRESS = '/no-such-page';

describe('main', () => {
  it('starts in #root, signed in from the saved session, on the page for the browser’s address', async () => {
    saveSession();
    window.history.replaceState(null, '', ADDRESS);
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);

    await act(() => import('./main'));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(root).toContainElement(screen.getByRole('navigation', { name: 'Sections' }));
    expect(window.location.pathname).toBe(ADDRESS);
  });
});
