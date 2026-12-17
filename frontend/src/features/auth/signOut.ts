import { createContext, useContext } from 'react';

type SignOut = () => Promise<void>;

/** Signs this browser out. AuthGate provides it, so the menu needs no props. */
export const SignOutContext = createContext<SignOut | null>(null);

export function useSignOut(): SignOut {
  const signOut = useContext(SignOutContext);
  if (!signOut) throw new Error('useSignOut is only for the app inside AuthGate.');
  return signOut;
}
