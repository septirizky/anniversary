import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiClient } from '../../services/apiClient.js';
import { createSocketClient } from '../../services/socketClient.js';
import { useToastMessage } from '../../app/Toast.jsx';
import CheckinDeskLinks from './CheckinDeskLinks.jsx';

function StatCard({ label, value, hint, accent = 'text-[#f5f0e5]' }) {
  return <article className="rounded-2xl border border-[#d3ae58]/20 bg-[#201e1b]/90 p-4 sm:p-5"><p className="text-xs text-[#9e9279]">{label}</p><p className={`mt-3 text-3xl font-semibold tracking-tight ${accent}`}>{value}</p>{hint && <p className="mt-1 text-[11px] text-[#8d836f]">{hint}</p>}</article>;
}

export default function CheckinDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('CHECKED_IN');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useToastMessage('error');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data } = await apiClient.get('/checkins/admin/dashboard', { params: { page, limit: 20, search: search.trim(), status } });
      setDashboard(data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Data kehadiran tidak dapat dimuat.');
    } finally { setLoading(false); }
  }, [page, search, status]);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, search ? 250 : 0); return () => window.clearTimeout(timer); }, [load, revision]);

  useEffect(() => {
    const socket = createSocketClient();
    const refresh = () => setRevision((value) => value + 1);
    socket.on('participant:checked-in', refresh);
    socket.on('connect', refresh);
    return () => { socket.off('participant:checked-in', refresh); socket.off('connect', refresh); socket.disconnect(); };
  }, []);

  const stats = dashboard?.stats;
  const rows = dashboard?.participants || [];

  return <main className="min-h-screen bdg-luxe-page text-[#f5f0e5]">
    <header className="border-b border-[#d3ae58]/20 bg-[#171615]/90"><div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-7"><div className="flex items-center gap-3"><img src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" className="h-10 w-auto shrink-0 drop-shadow-[0_3px_8px_rgba(0,0,0,.45)]" /><div><p className="text-sm font-semibold">Attendance overview</p><p className="text-xs text-[#9e9279]">Dashboard check-in · data tersimpan</p></div></div><div className="flex items-center gap-2"><Link to="/checkin" className="rounded-lg bg-[#d3ae58] px-3.5 py-2.5 text-xs font-semibold text-[#211b0d]">Buka scanner</Link></div></div></header>
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-7 sm:py-10">
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-[11px] font-semibold uppercase tracking-[.22em] text-[#d3ae58]">Hari acara</p><h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Kehadiran undangan</h1><p className="mt-2 text-sm text-[#9e9279]">Statistik undangan dan check-in diperbarui dari database.</p></div><button onClick={() => setRevision((value) => value + 1)} className="w-fit rounded-lg border border-[#d3ae58]/20 px-3.5 py-2.5 text-xs text-[#c2b9a5] hover:border-[#d3ae58]/25">Muat ulang data</button></div>
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-300/20 bg-rose-300/[.04] p-3.5 text-sm text-rose-100">{error}</p>}
      <CheckinDeskLinks />
      {stats ? <><section className="grid grid-cols-2 gap-3 lg:grid-cols-5"><StatCard label="Undangan aktif" value={stats.invitedCount.toLocaleString('id-ID')} hint="Undangan yang tidak dicabut"/><StatCard label="RSVP hadir" value={stats.attendingCount.toLocaleString('id-ID')} hint="Undangan aktif" accent="text-[#f0d68e]"/><StatCard label="Sudah check-in" value={stats.checkedInCount.toLocaleString('id-ID')} hint="Tercatat oleh server" accent="text-emerald-200"/><StatCard label="Belum check-in" value={stats.notCheckedInCount.toLocaleString('id-ID')} hint="Dari RSVP hadir" accent="text-[#f2ebd9]"/><StatCard label="Persentase hadir" value={`${stats.attendancePercentage}%`} hint="Check-in / RSVP hadir" accent="text-[#f0d68e]"/></section>
        <section className="mt-8 overflow-hidden rounded-3xl border border-[#d3ae58]/20 bg-[#201e1b]/90">
          <div className="flex flex-col gap-4 border-b border-[#d3ae58]/15 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h2 className="font-semibold">Daftar undangan</h2><p className="mt-1 text-xs text-[#9e9279]">{dashboard.total.toLocaleString('id-ID')} hasil sesuai filter</p></div><div className="grid gap-2 sm:grid-cols-[minmax(200px,280px)_180px]"><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} maxLength={100} placeholder="Cari nama atau kode" className="rounded-xl border border-[#d3ae58]/20 bdg-luxe-page px-3.5 py-2.5 text-sm outline-none placeholder:text-[#8d836f] focus:border-[#d3ae58]/40"/><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} className="rounded-xl border border-[#d3ae58]/20 bdg-luxe-page px-3.5 py-2.5 text-sm text-[#e7ddc5] outline-none focus:border-[#d3ae58]/40"><option value="ALL">Semua status</option><option value="CHECKED_IN">Sudah check-in</option><option value="NOT_CHECKED_IN">Belum check-in</option></select></div></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left"><thead className="bg-[#d3ae58]/[.04] text-[10px] uppercase tracking-wider text-[#9e9279]"><tr><th className="px-5 py-3 font-medium">Undangan</th><th className="px-5 py-3 font-medium">Karakter</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Waktu check-in</th></tr></thead><tbody className="divide-y divide-[#d3ae58]/15">{loading && !rows.length ? <tr><td colSpan="4" className="px-5 py-10 text-center text-sm text-[#9e9279]">Memuat data…</td></tr> : rows.length ? rows.map((person) => <tr key={person.id} className="hover:bg-[#d3ae58]/[.03]"><td className="px-5 py-4"><p className="text-sm font-medium">{person.fullName}</p><p className="mt-1 font-mono text-[10px] text-[#8d836f]">{person.participantCode}</p></td><td className="px-5 py-4 text-sm text-[#b7ad98]">{person.character?.name || '—'}</td><td className="px-5 py-4"><span className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${person.checkInStatus === 'CHECKED_IN' ? 'border-emerald-300/20 bg-emerald-300/[.06] text-emerald-200' : 'border-[#d3ae58]/15 bg-[#d3ae58]/[.04] text-[#f2ebd9]'}`}>{person.checkInStatus === 'CHECKED_IN' ? 'Hadir' : 'Belum hadir'}</span></td><td className="px-5 py-4 text-xs text-[#b7ad98]">{person.checkedInAt ? new Date(person.checkedInAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td></tr>) : <tr><td colSpan="4" className="px-5 py-10 text-center text-sm text-[#9e9279]">Tidak ada undangan pada filter ini.</td></tr>}</tbody></table></div>
          <footer className="flex items-center justify-between border-t border-[#d3ae58]/15 px-4 py-3 text-xs text-[#9e9279] sm:px-5"><span>Halaman {page} · {dashboard.total} undangan</span><div className="flex gap-2"><button disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border border-[#d3ae58]/20 px-3 py-2 disabled:opacity-35">Sebelumnya</button><button disabled={page * dashboard.limit >= dashboard.total || loading} onClick={() => setPage((value) => value + 1)} className="rounded-lg border border-[#d3ae58]/20 px-3 py-2 disabled:opacity-35">Berikutnya</button></div></footer>
        </section></> : !error ? <div className="grid min-h-48 place-items-center rounded-2xl border border-[#d3ae58]/20 text-sm text-[#9e9279]">Memuat statistik…</div> : null}
      <p className="mt-5 text-center text-[11px] text-[#8d836f]">Daftar hanya menampilkan nama, kode undangan, karakter, dan status kehadiran yang diperlukan untuk operasi.</p>
    </div>
  </main>;
}
