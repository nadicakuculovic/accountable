import { useState } from 'react';
import { Button, Group, Modal, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '../api/client';

type Props = {
  opened: boolean;
  onClose: () => void;
  /** The dialog's title, such as "Delete deal". */
  title: string;
  /** A fixed message, or a function that loads the counts and builds it. */
  message: string | (() => Promise<string>);
  /** A key for the loaded message, so it's fetched fresh for each record. */
  messageKey?: readonly unknown[];
  onConfirm: () => Promise<unknown>;
};

export function ConfirmDelete({ opened, onClose, title, message, messageKey, onConfirm }: Props) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loaded = useQuery({
    queryKey: ['delete-message', ...(messageKey ?? [])],
    queryFn: typeof message === 'function' ? message : () => Promise.resolve(message),
    enabled: opened,
    staleTime: 0,
    gcTime: 0,
  });

  const close = () => {
    if (deleting) return;
    setError(null);
    onClose();
  };

  const confirm = async () => {
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'The delete failed. Try again.');
    } finally {
      setDeleting(false);
    }
  };

  const text = typeof message === 'string' ? message : loaded.data;
  return (
    <Modal opened={opened} onClose={close} title={title} size="md">
      <Text mb="lg" mih={42}>
        {loaded.isError
          ? 'Couldn’t load what this delete affects. Try again.'
          : (text ?? 'Checking the linked records…')}
      </Text>
      {error ? (
        <Text c="var(--raspberry-ink)" size="sm" mb="md" role="alert">
          {error}
        </Text>
      ) : null}
      <Group justify="flex-end" gap="sm">
        <Button variant="default" onClick={close} disabled={deleting}>
          Cancel
        </Button>
        <Button color="danger" onClick={confirm} loading={deleting} disabled={!text}>
          Delete
        </Button>
      </Group>
    </Modal>
  );
}
