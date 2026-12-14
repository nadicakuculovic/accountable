import { Button } from '@mantine/core';
import { IconPlugConnectedX } from '@tabler/icons-react';
import { UNREACHABLE_MESSAGE } from '../api/client';

export function ServerUnreachable({
  onRetry,
  retrying = false,
}: {
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <div className="panel state-panel" role="alert">
      <IconPlugConnectedX size={28} stroke={1.75} aria-hidden className="state-icon" />
      <p className="state-text">{UNREACHABLE_MESSAGE}</p>
      <Button onClick={onRetry} loading={retrying}>
        Retry
      </Button>
    </div>
  );
}
