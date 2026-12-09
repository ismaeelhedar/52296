import { requirePermission } from '@/lib/session';

export const dynamic = 'force-dynamic';

/** Same app, same auth — a focused, mobile-first layout for reception staff. */
export default async function ReceptionLayout({ children }: { children: React.ReactNode }) {
  await requirePermission('checkin.view', 'checkin.scan', 'checkin.manual');
  return <div className="min-h-screen bg-[#05070D] flex justify-center"><div className="w-full max-w-[480px] min-h-screen relative">{children}</div></div>;
}
