import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../../test/render';
import { server } from '../../test/server';
import { OrganizationForm } from './OrganizationForm';

describe('OrganizationForm', () => {
  it('needs a name', async () => {
    server.use(http.get('/api/organizations/industries', () => HttpResponse.json(['Retail', 'Software'])));
    const { user } = renderWithProviders(<OrganizationForm opened onClose={() => {}} />);
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByRole('textbox', { name: 'Name' }), '   ');
    await user.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
  });
});
