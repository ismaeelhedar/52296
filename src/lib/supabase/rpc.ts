import 'server-only';
import { supabaseServer } from './server';
import { hashToken, parsePayload } from '../tokens';
import type { ScanResult } from '../types';

/**
 * Production versions of the demo services, calling the SQL functions in supabase/migrations/0003_functions.sql.
 * Swap these in lib/actions.ts when NEXT_PUBLIC_SUPABASE_URL is set.
 */
export async function rpcValidateScan(payload: string): Promise<ScanResult> {
  const token = parsePayload(payload);
  if (!token) return { status: 'invalid' };
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc('validate_scan', { p_token_hash: hashToken(token) });
  if (error) throw new Error(error.message);
  return data as ScanResult;
}

export async function rpcPerformCheckin(i: { guestId: string; qrId: string | null; count: number; method: 'qr' | 'manual' | 'override'; idempotencyKey: string; reason?: string; device?: string }) {
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc('perform_checkin', {
    p_guest_id: i.guestId, p_qr_code_id: i.qrId, p_count: i.count, p_method: i.method, p_idempotency_key: i.idempotencyKey, p_reason: i.reason ?? null, p_device: i.device ?? null,
  });
  if (error) throw new Error(error.message); // CAPACITY_EXCEEDED, QR_REVOKED, FORBIDDEN … map to messages in actions.ts
  return data as { ok: boolean; replayed: boolean; code: string; count: number; remaining: number; at: string };
}

export async function rpcGenerateQr(guestId: string, token: string) {
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc('generate_qr', { p_guest_id: guestId, p_token_hash: hashToken(token) });
  if (error) throw new Error(error.message);
  return data as string;
}
