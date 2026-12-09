'use client';
import { Printer } from 'lucide-react';
export function PrintButton() { return <button className="btn btn-pri" onClick={() => window.print()}><Printer size={18} />طباعة / PDF</button>; }
