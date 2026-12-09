'use client';
import { Printer } from 'lucide-react';

export function PrintButton() {
  return <button className="btn btn-sm btn-pri" onClick={() => window.print()}><Printer size={16} />طباعة / حفظ PDF</button>;
}
