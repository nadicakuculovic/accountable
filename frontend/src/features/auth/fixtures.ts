import type { LocalConfig, SupabaseConfig, Teammate } from './api';

export const ALEX: Teammate = {
  id: '00000000-0000-4000-8000-0000000000a1',
  name: 'Alex Rivera',
  email: 'alex.rivera@accountable.test',
};
export const JORDAN: Teammate = {
  id: '00000000-0000-4000-8000-0000000000a2',
  name: 'Jordan Lee',
  email: 'jordan.lee@accountable.test',
};
export const PRIYA: Teammate = {
  id: '00000000-0000-4000-8000-0000000000a3',
  name: 'Priya Natarajan',
  email: 'priya.natarajan@accountable.test',
};

export const LOCAL_CONFIG: LocalConfig = { mode: 'local', teammates: [ALEX, JORDAN, PRIYA] };

export const SUPABASE_CONFIG: SupabaseConfig = {
  mode: 'supabase',
  supabase_url: 'https://your-project-ref.supabase.co',
  supabase_publishable_key: 'your-publishable-key',
};

/** The stand-in's made-up token for a teammate, as the test handlers hand it out. */
export const standInTokenFor = (teammateId: string) => `stand-in-token-${teammateId}`;
