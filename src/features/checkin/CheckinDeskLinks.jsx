import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { useToast } from '../../app/Toast.jsx';
import { useConfirm } from '../../app/Dialog.jsx';

const VALIDITY = [[6, '6 jam'], [12, '12 jam'], [24, '24 jam'], [48, '2 hari'], [72, '3 hari']];
const STATUS = {
  ACTIVE: ['Aktif', 'border-emerald-300/25 bg-emerald-300/10 text-emerald-100'],
  EXPIRED: ['Kedaluwarsa', 'border-amber-200/25 bg-amber-200/10 text-amber-100'],
  DISABLED: ['Nonaktif', 'border-white/15 bg-white/5 text-[#b7ad98]'],
};

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// Admin panel: create links for volunteers' check-in desks (no login needed to scan).
export default function CheckinDeskLinks() {
  const toast = useToast();
  const confirm = useConfirm();
  const [desks, setDesks] = useState([]);
  const [label, setLabel] = useState('');
  const [validHours, setValidHours] = useState(24);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try { const { data } = await apiClient.get('/admin/checkin-desks'); setDesks(data.data.desks); }
    catch (cause) { toast.error(cause.response?.data?.error?.message || 'Link meja check-in belum dapat dimuat.'); }
    finally { setLoaded(true); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function share(desk) {
    if (!desk.url) { toast.error('Link ini tidak dapat ditampilkan lagi. Hapus lalu buat link baru.'); return; }
    if (await copy(desk.url)) toast.success(`Link "${desk.label}" disalin.`);
    else await confirm({ title: `Link ${desk.label}`, message: 'Salin link ini lalu bagikan ke panitia meja check-in.', copyText: desk.url, confirmLabel: 'Selesai', cancelLabel: null });
  }

  async function create(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await apiClient.post('/admin/checkin-desks', { label: label.trim(), validHours });
      setLabel('');
      await load();
      await share(data.data.desk);
    } catch (cause) {
      toast.error(cause.response?.data?.error?.details?.[0]?.message || cause.response?.data?.error?.message || 'Link belum dapat dibuat.');
    } finally { setBusy(false); }
  }

  async function toggle(desk) {
    setBusy(true);
    try { await apiClient.patch(`/admin/checkin-desks/${desk.id}`, { isActive: !desk.isActive }); toast.success(desk.isActive ? `"${desk.label}" dinonaktifkan.` : `"${desk.label}" diaktifkan lagi.`); await load(); }
    catch (cause) { toast.error(cause.response?.data?.error?.message || 'Status link belum dapat diubah.'); }
    finally { setBusy(false); }
  }

  async function remove(desk) {
    if (!await confirm({ title: `Hapus link "${desk.label}"?`, message: 'Link langsung tidak bisa dipakai lagi. Riwayat check-in dari meja ini tetap tersimpan.', confirmLabel: 'Hapus link', tone: 'danger' })) return;
    setBusy(true);
    try { await apiClient.delete(`/admin/checkin-desks/${desk.id}`); toast.success('Link meja dihapus.'); await load(); }
    catch (cause) { toast.error(cause.response?.data?.error?.message || 'Link belum dapat dihapus.'); }
    finally { setBusy(false); }
  }

  return <section className="mb-8 rounded-3xl border border-[#d3ae58]/25 bg-[#201e1b]/90 p-5 sm:p-6">
    <div className="flex flex-col gap-1"><p className="text-[11px] font-semibold uppercase tracking-[.22em] text-[#d3ae58]">Meja penerimaan</p><h2 className="text-lg font-semibold">Link scan untuk panitia</h2><p className="max-w-3xl text-sm leading-6 text-[#9e9279]">Buat satu link per meja check-in. Panitia cukup membuka link di HP atau laptop lalu langsung scan, tanpa login. Jangan bagikan link ke tamu: siapa pun yang memegang link bisa melakukan check-in. Nonaktifkan atau hapus link setelah acara.</p></div>
    <form onSubmit={create} className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_175px_auto]">
      <input value={label} onChange={(event) => setLabel(event.target.value)} required minLength={2} maxLength={40} placeholder="Nama meja, mis. Meja 1 – Lobby" className="rounded-xl border border-[#d3ae58]/20 bg-[#171615] px-3.5 py-2.5 text-sm outline-none placeholder:text-[#8d836f] focus:border-[#d3ae58]/50" />
      <select value={validHours} onChange={(event) => setValidHours(Number(event.target.value))} aria-label="Masa berlaku" className="rounded-xl border border-[#d3ae58]/20 bg-[#171615] px-3 py-2.5 text-sm outline-none [color-scheme:dark]">{VALIDITY.map(([value, text]) => <option key={value} value={value}>Berlaku {text}</option>)}</select>
      <button disabled={busy || label.trim().length < 2} className="rounded-xl bg-[#d3ae58] px-4 py-2.5 text-sm font-semibold text-[#211b0d] disabled:opacity-50">Buat link</button>
    </form>
    <div className="mt-4 grid gap-2">
      {desks.map((desk) => { const [statusText, statusClass] = STATUS[desk.status] || STATUS.DISABLED; return <article key={desk.id} className="flex flex-col gap-3 rounded-2xl border border-[#d3ae58]/15 bg-[#171615]/70 p-3.5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><b className="text-sm">{desk.label}</b><span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusClass}`}>{statusText}</span></div><p className="mt-1 text-[11px] text-[#8d836f]">Berlaku sampai {new Date(desk.expiresAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} · {desk.checkedIn} tamu di-check-in</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || desk.status !== 'ACTIVE'} onClick={() => share(desk)} className="rounded-lg border border-[#d3ae58]/40 px-3 py-2 text-xs font-medium text-[#f0d68e] hover:bg-[#d3ae58]/10 disabled:opacity-40">Salin link</button>
          <button type="button" disabled={busy || desk.status === 'EXPIRED'} onClick={() => toggle(desk)} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-[#c2b9a5] hover:bg-white/5 disabled:opacity-40">{desk.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
          <button type="button" disabled={busy} onClick={() => remove(desk)} className="rounded-lg px-3 py-2 text-xs text-rose-200 hover:bg-rose-400/10 disabled:opacity-40">Hapus</button>
        </div>
      </article>; })}
      {loaded && !desks.length && <p className="rounded-2xl border border-dashed border-[#d3ae58]/20 p-4 text-center text-sm text-[#8d836f]">Belum ada link meja. Buat satu link untuk setiap panitia atau meja penerimaan.</p>}
    </div>
  </section>;
}
