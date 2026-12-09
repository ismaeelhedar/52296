'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, ArchiveRestore } from 'lucide-react';
import { archiveGuestAction } from '@/lib/actions';
import { useToast } from '@/components/client';

export function ArchiveButton({ id, archived }: { id: string; archived: boolean }) {
  const [p, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <button className="btn btn-sm bg-white/10 text-ivory" disabled={p} onClick={() => start(async () => {
      if (!archived && !confirm('أرشفة هذه الدعوة؟ لن يمكن تسجيل دخولها.')) return;
      const r = await archiveGuestAction(id, !archived);
      toast(r.ok ? { tone: 'ok', title: archived ? 'تمت الاستعادة' : 'تمت الأرشفة' } : { tone: 'err', title: r.error });
      router.refresh();
    })}>{archived ? <><ArchiveRestore size={15} />استعادة</> : <><Archive size={15} />أرشفة</>}</button>
  );
}
