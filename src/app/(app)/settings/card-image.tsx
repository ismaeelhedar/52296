'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, ImagePlus, Trash2 } from 'lucide-react';
import { setCardImageAction } from '@/lib/actions';
import { prepareUpload, renderCard } from '@/components/invite-card';
import type { CardData } from '@/lib/invite';
import { Modal, Spinner, useToast } from '@/components/client';
import { Crest } from '@/components/ui';

/** Image printed on the invitation card instead of the monogram (logo or photo). */
export function CardImagePicker({ image, shape, canEdit, sample }: { image: string | null; shape: 'contain' | 'circle'; canEdit: boolean; sample: Omit<CardData, 'image' | 'imageShape'> }) {
  const [p, start] = useTransition();
  const [preview, setPreview] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const save = (op: Parameters<typeof setCardImageAction>[0], ok: string) => start(async () => {
    const r = await setCardImageAction(op);
    if (r.ok) { toast({ tone: 'ok', title: ok }); router.refresh(); } else toast({ tone: 'err', title: r.error });
  });
  const onFile = async (f: File) => {
    if (!/^image\/(png|jpeg|webp|heic|heif)$/.test(f.type) && !/\.(png|jpe?g|webp)$/i.test(f.name)) { toast({ tone: 'err', title: 'اختر صورة PNG أو JPG' }); return; }
    if (f.size > 15_000_000) { toast({ tone: 'err', title: 'الصورة أكبر من 15MB' }); return; }
    let dataUrl: string;
    try { dataUrl = await prepareUpload(f); } catch { toast({ tone: 'err', title: 'تعذّرت قراءة الصورة', desc: 'جرّب PNG أو JPG' }); return; }
    save({ image: dataUrl }, 'تم رفع الصورة');
  };
  const showPreview = async () => {
    setBuilding(true);
    try { setPreview(URL.createObjectURL(await renderCard({ ...sample, image, imageShape: shape }))); } finally { setBuilding(false); }
  };

  return (
    <div className="fld">
      <label>الصورة أعلى البطاقة</label>
      <div className="flex flex-wrap items-center gap-4">
        <div className="w-[120px] h-[120px] rounded-2xl card-dark flex items-center justify-center overflow-hidden flex-none">
          {image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={image} alt="" className={shape === 'circle' ? 'w-[92px] h-[92px] rounded-full object-cover border-[3px] border-gold' : 'max-w-[100px] max-h-[100px] object-contain'} />
            : <Crest size={84} text={sample.monogram} />}
        </div>
        <div className="flex flex-col gap-2.5">
          {canEdit && <div className="flex flex-wrap gap-2">
            <label className={`btn btn-sm btn-sec cursor-pointer ${p ? 'opacity-60 pointer-events-none' : ''}`}>{p ? <Spinner /> : <ImagePlus size={16} />}{image ? 'تغيير الصورة' : 'رفع صورة'}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} /></label>
            {image && <button type="button" className="btn btn-sm btn-ghost" disabled={p} onClick={() => save({ image: null }, 'أُزيلت الصورة، يعود الشعار')}><Trash2 size={16} />إزالة</button>}
          </div>}
          {image && canEdit && <div className="seg" role="radiogroup" aria-label="شكل الصورة">
            <button type="button" className={shape === 'contain' ? 'on' : ''} onClick={() => save({ shape: 'contain' }, 'تم')}>كما هي</button>
            <button type="button" className={shape === 'circle' ? 'on' : ''} onClick={() => save({ shape: 'circle' }, 'تم')}>داخل دائرة</button>
          </div>}
          <button type="button" className="btn btn-sm btn-ghost self-start" disabled={building} onClick={showPreview}>{building ? <Spinner /> : <Eye size={16} />}معاينة البطاقة</button>
        </div>
      </div>
      <div className="hint">شعار بخلفية شفافة (PNG) يظهر «كما هي»، وصورة شخصية أجمل «داخل دائرة». بدون صورة يظهر الشعار ({sample.monogram}).</div>
      <Modal open={!!preview} onClose={() => { if (preview) URL.revokeObjectURL(preview); setPreview(null); }} title="معاينة البطاقة" sub="بضيف تجريبي، ورمز QR غير حقيقي" width={460}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview && <img src={preview} alt="معاينة بطاقة الدعوة" className="w-full rounded-xl" />}
      </Modal>
    </div>
  );
}
