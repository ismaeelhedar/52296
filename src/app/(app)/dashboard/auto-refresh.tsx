'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** Demo stand-in for Supabase Realtime: re-fetches server data periodically. Production: subscribe to attendance_transactions inserts. */
export function AutoRefresh({ seconds = 20 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => { if (document.visibilityState === 'visible') router.refresh(); }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
