import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../test/render';
import { FormDialog } from './FormDialog';

function setup({ saving = false, saveLabel }: { saving?: boolean; saveLabel?: string } = {}) {
  const onClose = vi.fn();
  const onSubmit = vi.fn((event?: { preventDefault: () => void }) => event?.preventDefault());
  const view = renderWithProviders(
    <FormDialog
      opened
      onClose={onClose}
      title="Add deal"
      onSubmit={onSubmit}
      saving={saving}
      saveLabel={saveLabel}
    >
      <label>
        Name
        <input name="name" />
      </label>
    </FormDialog>,
  );
  const dialog = () => within(screen.getByRole('dialog', { name: 'Add deal' }));
  return { ...view, onClose, onSubmit, dialog };
}

describe('FormDialog', () => {
  it('submits the form on Save', async () => {
    const { user, dialog, onSubmit, onClose } = setup();
    await user.type(dialog().getByRole('textbox', { name: 'Name' }), 'Dock scheduling');
    await user.click(dialog().getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes without saving on Cancel, Esc or the close button', async () => {
    const { user, dialog, onSubmit, onClose } = setup();
    await user.click(dialog().getByRole('button', { name: 'Cancel' }));
    await user.keyboard('{Escape}');
    await user.click(dialog().getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('disables Save and Cancel while saving, and stays open on Esc', async () => {
    const { user, dialog, onClose } = setup({ saving: true });
    expect(dialog().getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(dialog().getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('can name its Save button for the job', () => {
    const { dialog } = setup({ saveLabel: 'Log activity' });
    expect(dialog().getByRole('button', { name: 'Log activity' })).toHaveAttribute(
      'type',
      'submit',
    );
  });
});
