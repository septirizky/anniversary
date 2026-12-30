// Numbered pager used by staff list pages (20 rows per page).
function pageNumbers(page, pageCount) {
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b);
  return sorted.flatMap((n, i) => (i && n - sorted[i - 1] > 1 ? ['…', n] : [n]));
}

export function Pagination({ page, pageCount, onChange, scrollTarget }) {
  if (pageCount <= 1) return null;
  const go = (n) => { onChange(n); (scrollTarget && document.getElementById(scrollTarget))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const base = 'min-w-9 rounded-lg border px-3 py-1.5 text-sm tabular-nums';
  return <nav aria-label="Halaman" className="mt-5 flex flex-wrap items-center justify-center gap-2">
    <button type="button" disabled={page === 1} onClick={() => go(page - 1)} className={`${base} border-[#d3ae58]/30 text-[#f0d68e] hover:bg-[#d3ae58]/10 disabled:opacity-40`}>‹ Sebelumnya</button>
    {pageNumbers(page, pageCount).map((n, i) => n === '…'
      ? <span key={`gap-${i}`} className="px-1 text-[#9e9279]">…</span>
      : <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => go(n)} className={`${base} ${n === page ? 'border-[#d3ae58] bg-[#d3ae58] font-semibold text-[#261d0c]' : 'border-[#d3ae58]/30 text-[#f0d68e] hover:bg-[#d3ae58]/10'}`}>{n}</button>)}
    <button type="button" disabled={page === pageCount} onClick={() => go(page + 1)} className={`${base} border-[#d3ae58]/30 text-[#f0d68e] hover:bg-[#d3ae58]/10 disabled:opacity-40`}>Berikutnya ›</button>
  </nav>;
}
