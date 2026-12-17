import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { cleanup } from '@testing-library/react';
import { notifications } from '@mantine/notifications';
import { configureAuth } from '../api/client';
import { server } from './server';

// jsdom lacks these, and Mantine uses them.
if (!window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
window.HTMLElement.prototype.scrollIntoView ??= () => {};

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  // Mantine keeps its messages in one store for the whole file. Past five, new ones
  // wait in a queue unseen, so a test could miss its own or find an earlier test's.
  notifications.clean();
  // jsdom keeps local storage and the page's root element for the whole file, so one
  // test's dark mode would carry into the next.
  localStorage.clear();
  document.documentElement.removeAttribute('data-mantine-color-scheme');
  // The API client keeps the session the app started with, so the next test starts without one.
  configureAuth({ getToken: async () => null, onUnauthorized: () => {} });
});
afterAll(() => server.close());
