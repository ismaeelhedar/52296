import { requirePermission } from '@/lib/session';
import { receptionProps } from '@/components/reception/data';
import { Scanner } from '@/components/reception/scanner';

export const metadata = { title: 'ماسح الدخول' };

export default async function CheckInPage() {
  const s = await requirePermission('checkin.scan');
  return <Scanner {...receptionProps(s)} />;
}
