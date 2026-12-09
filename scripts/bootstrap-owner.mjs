#!/usr/bin/env node
/**
 * Creates the FIRST owner. There is no public owner registration.
 * Usage: node --env-file=.env.local scripts/bootstrap-owner.mjs --email you@example.com --name "اسماعيل" --username ismaeel
 * Refuses to run if an active owner already exists.
 */
import { createClient } from '@supabase/supabase-js';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > -1 ? process.argv[i + 1] : undefined; };
const email = arg('email'), name = arg('name'), username = arg('username');
if (!email || !name || !username) { console.error('Usage: --email --name --username'); process.exit(1); }
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const { count } = await sb.from('user_roles').select('user_id', { count: 'exact', head: true }).eq('role_id', 'owner');
if (count && count > 0) { console.error('An owner already exists. Aborting.'); process.exit(1); }

const { data: invited, error } = await sb.auth.admin.inviteUserByEmail(email);
if (error) { console.error(error.message); process.exit(1); }
const id = invited.user.id;
const p = await sb.from('profiles').insert({ id, full_name: name, username, email });
if (p.error) { console.error(p.error.message); process.exit(1); }
const r = await sb.from('user_roles').insert({ user_id: id, role_id: 'owner' });
if (r.error) { console.error(r.error.message); process.exit(1); }
console.log(`Owner created and invited: ${email}`);
