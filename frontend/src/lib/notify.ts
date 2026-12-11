import { notifications } from '@mantine/notifications';
import { ApiError } from '../api/client';

/** A short confirmation, such as "Deal added". */
export function notifySaved(message: string) {
  notifications.show({ message, color: 'seaGreen', autoClose: 3500 });
}

export function notifyError(message: string) {
  notifications.show({ message, color: 'danger', autoClose: 6000 });
}

/** For a failed change: the server's own message where it has one. */
export function notifyFailure(error: unknown, fallback = 'That didn’t save. Try again.') {
  notifyError(error instanceof ApiError && error.kind !== 'server' ? error.message : fallback);
}
