'use client';
import { useEffect } from 'react';

/** Sections marked .rv fade up as they scroll into view (skipped when the visitor prefers less motion). */
export function RevealAll() {
  useEffect(() => {
    const root = document.documentElement;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.classList.add('rv-on');
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    document.querySelectorAll('.rv').forEach((el) => io.observe(el));
    return () => { io.disconnect(); root.classList.remove('rv-on'); };
  }, []);
  return null;
}
