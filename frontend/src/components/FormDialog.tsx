import type { FormEvent, ReactNode } from 'react';
import { Button, Group, Modal, Stack } from '@mantine/core';

type Props = {
  opened: boolean;
  onClose: () => void;
  title: string;
  onSubmit: (event?: FormEvent<HTMLFormElement>) => void;
  saving: boolean;
  saveLabel?: string;
  children: ReactNode;
  size?: string | number;
};

/** A form in a dialog. Esc or Cancel closes it without saving; Save is disabled while saving. */
export function FormDialog({
  opened,
  onClose,
  title,
  onSubmit,
  saving,
  saveLabel = 'Save',
  children,
  size = 'lg',
}: Props) {
  return (
    <Modal
      opened={opened}
      onClose={() => !saving && onClose()}
      title={title}
      size={size}
      closeButtonProps={{ 'aria-label': 'Close' }}
    >
      <form onSubmit={onSubmit} noValidate>
        <Stack gap="md">{children}</Stack>
        <Group justify="flex-end" gap="sm" mt="xl">
          <Button variant="default" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {saveLabel}
          </Button>
        </Group>
      </form>
    </Modal>
  );
}
