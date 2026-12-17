import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { hashKey, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { configureAuth } from '../../api/client';
import { keys } from '../../api/keys';
import { ServerUnreachable } from '../../components/ServerUnreachable';
import { getAuthConfig } from './api';
import { startSession, type StartedSession } from './session';
import { SignOutContext } from './signOut';
import { SignInScreen } from './SignInScreen';
import './auth.css';

/** Asks the backend for its mode, starts the matching session and hands its token to the API client. */
async function setUpSession(): Promise<StartedSession> {
  const started = await startSession(await getAuthConfig());
  const { session } = started;
  // Before anything else asks for data, so every request carries the token.
  configureAuth({
    getToken: session.getToken,
    onUnauthorized: () => void session.signOut(),
  });
  return started;
}

/** Drops everything the last person loaded, so the next person sees none of it. */
function forgetData(queryClient: QueryClient) {
  const kept = hashKey(keys.authConfig);
  queryClient.removeQueries({ predicate: (query) => query.queryHash !== kept });
  queryClient.getMutationCache().clear();
}

function Gate({ started, children }: { started: StartedSession; children: ReactNode }) {
  const { session } = started;
  const signedIn = useSyncExternalStore(session.onChange, session.isSignedIn);
  const queryClient = useQueryClient();

  // Runs once the app has gone, so no page is left to fetch its data again.
  useEffect(() => {
    if (!signedIn) forgetData(queryClient);
  }, [signedIn, queryClient]);

  // The address stays as it is, so signing in opens the page that was asked for.
  if (!signedIn) return <SignInScreen started={started} />;
  return <SignOutContext value={session.signOut}>{children}</SignOutContext>;
}

/** Shows the sign-in screen while signed out, and the app once signed in. */
export function AuthGate({ children }: { children: ReactNode }) {
  const setup = useQuery({
    queryKey: keys.authConfig,
    queryFn: setUpSession,
    // One session for the life of the page.
    staleTime: Infinity,
    gcTime: Infinity,
  });

  if (setup.data) return <Gate started={setup.data}>{children}</Gate>;
  // The config is the first request, so a failure here is almost always the server being down.
  if (setup.isError) {
    return (
      <main className="signin-page">
        <ServerUnreachable onRetry={() => setup.refetch()} retrying={setup.isFetching} />
      </main>
    );
  }
  return null;
}
