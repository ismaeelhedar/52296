'use client';
import { useState } from 'react';
import { Download } from 'lucide-react';
import type { CardData } from '@/lib/invite';
import { safeFileName } from '@/lib/invite';
import { downloadBlob, renderCard } from '@/components/invite-card';

export function SaveCard({ data }: { data: CardData }) {
  const [busy, setBusy] = useState(false);
  return (
    <button className="btn btn-gold btn-lg w-full mt-1" disabled={busy} onClick={async () => {
      setBusy(true);
      try { downloadBlob(await renderCard(data), `${safeFileName(`دعوة ${data.guestName}`)}.png`); } finally { setBusy(false); }
    }}><Download size={18} />{busy ? 'جارٍ التحضير…' : 'حفظ البطاقة في الصور'}</button>
  );
}
