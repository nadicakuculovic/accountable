import { useQuery } from '@tanstack/react-query';
import { api } from '../../api/client';
import { keys } from '../../api/keys';

/** A made-up teammate the local copy's stand-in sign-in offers. */
export type Teammate = { id: string; name: string; email: string };

export type LocalConfig = { mode: 'local'; teammates: Teammate[] };
export type SupabaseConfig = {
  mode: 'supabase';
  supabase_url: string;
  supabase_publishable_key: string;
};
/** Which sign-in this backend uses, asked for before anything shows. */
export type AuthConfig = LocalConfig | SupabaseConfig;

export type StandInToken = { access_token: string };

export const getAuthConfig = () => api<AuthConfig>('/api/auth/config');

export const getStandInToken = (teammateId: string) =>
  api<StandInToken>('/api/auth/stand-in', { method: 'POST', body: { user_id: teammateId } });

/** The person signed in. Their name is the backend's: the display name, or else the email. */
export type Me = Teammate;

export const getMe = () => api<Me>('/api/me');

export function useMe() {
  return useQuery({ queryKey: keys.me, queryFn: getMe });
}
