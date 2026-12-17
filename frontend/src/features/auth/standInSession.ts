import { getStandInToken } from './api';
import type { Session, TeammateCredentials } from './session';

/** Where the stand-in keeps its token. The end-to-end tests read the same key. */
export const STAND_IN_SESSION_KEY = 'accountable-session';

/**
 * The local copy's session: a token from the backend's stand-in sign-in, kept in local storage.
 * It can't be renewed, so a token that has run out means signing in again.
 */
export function createStandInSession(): Session<TeammateCredentials> {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  const token = () => localStorage.getItem(STAND_IN_SESSION_KEY);

  return {
    isSignedIn: () => token() !== null,
    getToken: async () => token(),
    async signIn({ teammateId }) {
      const { access_token } = await getStandInToken(teammateId);
      localStorage.setItem(STAND_IN_SESSION_KEY, access_token);
      notify();
    },
    async signOut() {
      localStorage.removeItem(STAND_IN_SESSION_KEY);
      notify();
    },
    onChange(listener) {
      // Another tab's sign-in or sign-out arrives as a storage event. A null key means that
      // tab cleared the whole storage.
      const onStorage = (event: StorageEvent) => {
        if (event.key === STAND_IN_SESSION_KEY || event.key === null) listener();
      };
      listeners.add(listener);
      window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', onStorage);
      };
    },
  };
}
