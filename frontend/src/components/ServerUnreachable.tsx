import { Button } from '@mantine/core';
import { IconPlugConnectedX } from '@tabler/icons-react';
import { UNREACHABLE_MESSAGE, isUnreachable } from '../api/client';

type Props = {
  onRetry: () => void;
  retrying?: boolean;
  /** The failed load's error. The token check's 503 brings its own message, about the sign-in service. */
  error?: unknown;
};

export function ServerUnreachable({ onRetry, retrying = false, error }: Props) {
  return (
    <div className="panel state-panel" role="alert">
      <IconPlugConnectedX size={28} stroke={1.75} aria-hidden className="state-icon" />
      <p className="state-text">{isUnreachable(error) ? error.message : UNREACHABLE_MESSAGE}</p>
      <Button onClick={onRetry} loading={retrying}>
        Retry
      </Button>
    </div>
  );
}
