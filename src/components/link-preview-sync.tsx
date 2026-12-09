'use client';
import { useEffect, useRef } from 'react';
import { setPreviewImageAction } from '@/lib/actions';
import { renderAppIcon, renderPreview } from '@/components/invite-card';
import { previewSig, type PreviewInputs } from '@/lib/invite';

/**
 * Keeps the WhatsApp link-preview image in step with the wedding details: when names, date, venue
 * or the card image change, it is redrawn here (the browser shapes Arabic text correctly) and saved.
 */
export function LinkPreviewSync({ inputs, stored }: { inputs: PreviewInputs; stored: string }) {
  const sig = previewSig(inputs);
  const tried = useRef('');
  useEffect(() => {
    if (sig === stored || tried.current === sig) return;
    tried.current = sig;
    (async () => {
      try { await setPreviewImageAction(await renderPreview(inputs), sig, await renderAppIcon(inputs)); } catch { /* retried on the next visit */ }
    })();
  }, [sig, stored, inputs]);
  return null;
}
