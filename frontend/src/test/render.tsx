import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MantineProvider } from '@mantine/core';
import { ModalsProvider } from '@mantine/modals';
import { Notifications } from '@mantine/notifications';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, type Location } from 'react-router';
import { createQueryClient } from '../api/queryClient';
import { colorSchemeManager, cssVariablesResolver, theme } from '../theme/theme';

type Options = {
  /** The starting address, such as /contacts?q=acme */
  route?: string;
  /** A route pattern, when the component reads params such as :id */
  path?: string;
};

export function renderWithProviders(ui: ReactElement, { route = '/', path }: Options = {}) {
  const queryClient = createQueryClient();
  const seen: { location?: Location } = {};
  function LocationSpy() {
    seen.location = useLocation();
    return null;
  }
  const user = userEvent.setup();
  const result = render(
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="light"
      colorSchemeManager={colorSchemeManager}
      env="test"
    >
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>
          <ModalsProvider>
            <Notifications />
            {path ? (
              <Routes>
                <Route path={path} element={ui} />
              </Routes>
            ) : (
              ui
            )}
            <LocationSpy />
          </ModalsProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>,
  );
  return {
    ...result,
    user,
    queryClient,
    location: () => seen.location!,
    search: () => new URLSearchParams(seen.location!.search),
  };
}
