'use client';
import { RefreshCw, WifiOff } from 'lucide-react';

export default function Error({ reset, error }: { reset: () => void; error: Error & { digest?: string } }) {
  return (
    <div className="card flex-1 flex items-center justify-center py-16">
      <div className="text-center max-w-[520px] flex flex-col items-center gap-3">
        <div className="w-[84px] h-[84px] rounded-full bg-err-bg text-err flex items-center justify-center"><WifiOff size={38} strokeWidth={1.5} /></div>
        <h2 className="disp text-3xl mt-1">تعذّر تحميل الصفحة</h2>
        <p className="text-ink-600 text-[14.5px] leading-8">حدث خطأ أثناء الاتصال بالسيرفر. لم يتغيّر أي شيء في البيانات.</p>
        <button className="btn btn-pri" onClick={reset}><RefreshCw size={18} />إعادة المحاولة</button>
        {error.digest && <div className="font-mono text-[11.5px] text-ink-500">رقم الخطأ {error.digest}</div>}
      </div>
    </div>
  );
}
