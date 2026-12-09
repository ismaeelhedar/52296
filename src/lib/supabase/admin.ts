import 'server-only';
import { createClient } from '@supabase/supabase-js';

/**
 * Service-role client: bypasses RLS. ONLY for staff invitations, session revocation and the owner bootstrap.
 * This module is server-only; importing it from a client component fails the build.
 */
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
