import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiClient } from '../../services/apiClient.js';
import { useToast, useToastMessage } from '../../app/Toast.jsx';
import { Pagination } from '../../app/Pagination.jsx';

const PAGE_SIZE = 20;
const statusLabel = { ACTIVE: 'Hadir', CANCELLED: 'Dibatalkan' };

export default function ParticipantManagementPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useToastMessage('error');

  useEffect(() => { setPage(1); }, [search]);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      apiClient.get('/admin/participants', { params: { search: search || undefined, page, limit: PAGE_SIZE } })
        .then(({ data }) => {
          if (!active) return;
          const count = data.meta?.total ?? data.data.participants.length;
          const lastPage = Math.max(1, Math.ceil(count / PAGE_SIZE));
          if (page > lastPage) { setPage(lastPage); return; }
          setItems(data.data.participants); setTotal(count);
        })
        .catch(() => setError('Daftar peserta gagal dimuat.'));
    }, search ? 250 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [search, page]);

  async function exportExcel() {
    if (exporting) return;
    setExporting(true);
    try {
      const { data } = await apiClient.get('/admin/participants/export.xlsx', { params: { search: search || undefined }, responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `peserta-hadir-bdg-25th-${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('File Excel peserta berhasil diunduh.');
    } catch { toast.error('Ekspor Excel gagal. Coba lagi.'); }
    finally { setExporting(false); }
  }

  const first = (page - 1) * PAGE_SIZE + 1;
  return <main className="min-h-screen bdg-luxe-page px-5 py-9 text-[#f5f0e5]"><div id="participant-list" className="mx-auto max-w-6xl scroll-mt-4">
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div><p className="text-xs uppercase tracking-[.2em] text-[#d3ae58]">Direktori peserta</p><h1 className="mt-2 text-3xl font-semibold">Peserta</h1><p className="mt-1 text-xs text-[#9e9279]">{total ? `${first}–${first + items.length - 1} dari ${total} peserta` : '0 peserta'}</p></div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, kode, nomor…" className="staff-input mt-0 sm:max-w-sm"/><button type="button" onClick={exportExcel} disabled={exporting} className="shrink-0 rounded-xl border border-[#d3ae58]/45 px-4 py-3 text-sm font-medium text-[#f0d68e] hover:bg-[#d3ae58]/10 disabled:opacity-50">{exporting ? 'Menyiapkan…' : 'Ekspor Excel'}</button></div>
    </div>
    {error && <p role="alert" className="mt-5 text-rose-200">{error}</p>}
    <div className="mt-6 overflow-hidden rounded-2xl border border-[#d3ae58]/20"><div className="hidden grid-cols-[1.2fr_1fr_1fr_.8fr] gap-4 bg-[#d3ae58]/[.06] px-5 py-3 text-xs text-[#9e9279] sm:grid"><span>Nama</span><span>Kode peserta</span><span>Karakter</span><span>Status</span></div>{items.map((item) => <Link key={item.id} to={`/participants/${item.id}`} className="grid gap-2 border-t border-[#d3ae58]/15 px-5 py-4 transition hover:bg-[#d3ae58]/[.05] sm:grid-cols-[1.2fr_1fr_1fr_.8fr] sm:items-center sm:gap-4"><span className="font-medium">{item.fullName}<small className="block text-xs font-normal text-[#9e9279]">{item.invitationId?.invitationCode}</small></span><span className="font-mono text-xs text-[#b7ad98]">{item.participantCode}</span><span className="text-sm text-[#c2b9a5]">{item.characterId?.name || '—'}</span><span className="text-xs text-[#f0d68e]">{statusLabel[item.status] || item.status}{item.checkIn?.status === 'CHECKED_IN' && <span className="ml-2 text-emerald-300">· Sudah check-in</span>}</span></Link>)}{items.length === 0 && <p className="border-t border-[#d3ae58]/15 py-12 text-center text-sm text-[#9e9279]">Belum ada peserta.</p>}</div>
    <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / PAGE_SIZE))} onChange={setPage} scrollTarget="participant-list" />
  </div></main>;
}
