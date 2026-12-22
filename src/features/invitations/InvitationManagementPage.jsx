import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { apiClient } from '../../services/apiClient.js';
import { useToast } from '../../app/Toast.jsx';
import { invitationResultsCsv, MAX_PARTY_SIZE, parseInvitationSpreadsheet } from './invitationSpreadsheet.js';
import { useConfirm } from '../../app/Dialog.jsx';

const empty = { recipientName: '', recipientPhone: '', attendeeLimit: 1, note: '', sentBy: '' };
const partyLabel = (limit) => (limit === 1 ? '1 orang' : `${limit} orang (+${limit - 1} pendamping)`);
const statusLabel = { PENDING: 'Menunggu RSVP', ATTENDING: 'Hadir', DECLINED: 'Tidak hadir', REVOKED: 'Dibatalkan' };

const PAGE_SIZE = 20;

function pageNumbers(page, pageCount) {
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b);
  return sorted.flatMap((n, i) => (i && n - sorted[i - 1] > 1 ? ['…', n] : [n]));
}

function Pagination({ page, pageCount, onChange }) {
  if (pageCount <= 1) return null;
  const go = (n) => { onChange(n); document.getElementById('invitation-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const base = 'min-w-9 rounded-lg border px-3 py-1.5 text-sm tabular-nums';
  return <nav aria-label="Halaman undangan" className="mt-5 flex flex-wrap items-center justify-center gap-2">
    <button type="button" disabled={page === 1} onClick={() => go(page - 1)} className={`${base} border-[#d3ae58]/30 text-[#f0d68e] hover:bg-[#d3ae58]/10 disabled:opacity-40`}>‹ Sebelumnya</button>
    {pageNumbers(page, pageCount).map((n, i) => n === '…'
      ? <span key={`gap-${i}`} className="px-1 text-[#9e9279]">…</span>
      : <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => go(n)} className={`${base} ${n === page ? 'border-[#d3ae58] bg-[#d3ae58] font-semibold text-[#261d0c]' : 'border-[#d3ae58]/30 text-[#f0d68e] hover:bg-[#d3ae58]/10'}`}>{n}</button>)}
    <button type="button" disabled={page === pageCount} onClick={() => go(page + 1)} className={`${base} border-[#d3ae58]/30 text-[#f0d68e] hover:bg-[#d3ae58]/10 disabled:opacity-40`}>Berikutnya ›</button>
  </nav>;
}

export default function InvitationManagementPage() {
  const confirm = useConfirm();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [newLink, setNewLink] = useState('');
  const [copied, setCopied] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const [exporting, setExporting] = useState(false);
  const [batchFileName, setBatchFileName] = useState('');
  const [batchRows, setBatchRows] = useState([]);
  const [batchResults, setBatchResults] = useState([]);
  const [error, setError] = useState('');
  const [batchError, setBatchError] = useState('');
  const [busy, setBusy] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const fileInput = useRef(null);

  async function load(targetPage = page) {
    const { data } = await apiClient.get('/admin/invitations', { params: { search: search || undefined, page: targetPage, limit: PAGE_SIZE } });
    const count = data.meta?.total ?? data.data.invitations.length;
    const lastPage = Math.max(1, Math.ceil(count / PAGE_SIZE));
    if (targetPage > lastPage) { setPage(lastPage); return; }
    setItems(data.data.invitations); setTotal(count);
  }
  useEffect(() => { setPage(1); }, [search]);
  useEffect(() => {
    const timer = setTimeout(() => { load(page).catch(() => { setError('Undangan gagal dimuat.'); toast.error('Undangan gagal dimuat.'); }); }, search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [search, page]);

  async function create(event) {
    event.preventDefault(); setError(''); setNewLink(''); setCopied(false); setBusy(true);
    try {
      const { data } = await apiClient.post('/admin/invitations', { ...form, attendeeLimit: Number(form.attendeeLimit) });
      setNewLink(data.data.invitation.url); setForm(empty); if (page === 1) await load(1); else setPage(1);
      toast.success(`Undangan untuk ${data.data.invitation.recipientName} berhasil dibuat.`);
    } catch (cause) { const message = cause.response?.data?.error?.message || 'Undangan tidak dapat dibuat.'; setError(message); toast.error(message); }
    finally { setBusy(false); }
  }

  async function selectSpreadsheet(event) {
    const file = event.target.files?.[0];
    setBatchRows([]); setBatchResults([]); setBatchError(''); setBatchFileName(file?.name || '');
    if (!file) return;
    setParsing(true);
    try { const rows = await parseInvitationSpreadsheet(file); setBatchRows(rows); toast.info(`${rows.length} baris terbaca dari ${file.name}. Periksa lalu buat undangan.`); }
    catch (cause) { const message = cause.message || 'File Excel tidak dapat dibaca.'; setBatchError(message); toast.error(message); }
    finally { setParsing(false); }
  }

  async function importBatch() {
    if (!batchRows.length || batchBusy) return;
    setBatchError(''); setBatchBusy(true);
    try {
      const { data } = await apiClient.post('/admin/invitations/import', { invitations: batchRows });
      setBatchResults(data.data.invitations); setBatchRows([]); setBatchFileName('');
      if (fileInput.current) fileInput.current.value = '';
      if (page === 1) await load(1); else setPage(1);
      toast.success(`${data.data.count} undangan berhasil dibuat dari Excel.`);
    } catch (cause) { const message = cause.response?.data?.error?.message || 'Undangan batch gagal dibuat. Tidak ada data batch yang disimpan.'; setBatchError(message); toast.error(message); }
    finally { setBatchBusy(false); }
  }

  async function revoke(item) {
    if (!await confirm({ title: `Batalkan undangan ${item.recipientName}?`, message: 'Link undangan ini tidak akan bisa dipakai lagi untuk RSVP. Tindakan ini tidak dapat dibatalkan.', confirmLabel: 'Batalkan undangan', cancelLabel: 'Kembali', tone: 'danger' })) return;
    try { await apiClient.post(`/admin/invitations/${item.id}/revoke`); await load(); toast.success(`Undangan ${item.recipientName} dibatalkan.`); }
    catch (cause) { toast.error(cause.response?.data?.error?.message || 'Undangan tidak dapat dibatalkan.'); }
  }

  async function copyLink(item, url = item.url) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((current) => (current === item.id ? '' : current)), 2000);
      toast.success(`Link undangan ${item.recipientName} disalin.`);
    } catch { await confirm({ title: 'Salin link undangan', message: `Browser tidak mengizinkan salin otomatis. Salin link untuk ${item.recipientName} di bawah ini.`, copyText: url, confirmLabel: 'Selesai', cancelLabel: null }); }
  }

  // Invitations created before links were stored cannot show their old link; issue a new one.
  async function issueLink(item) {
    if (!await confirm({ title: `Buat link baru untuk ${item.recipientName}?`, message: 'Link lama tidak tersimpan di sistem. Jika link lama sudah terlanjur dikirim, link itu tidak akan berlaku lagi — kirim ulang link yang baru ke tamu.', confirmLabel: 'Buat link baru' })) return;
    setError('');
    try {
      const { data } = await apiClient.post(`/admin/invitations/${item.id}/rotate-link`);
      await load();
      try { await navigator.clipboard.writeText(data.data.url); toast.success(`Link baru untuk ${item.recipientName} dibuat dan disalin.`); }
      catch { toast.success(`Link baru untuk ${item.recipientName} dibuat. Gunakan "Salin link".`); }
    } catch (cause) { toast.error(cause.response?.data?.error?.message || 'Link baru tidak dapat dibuat.'); }
  }

  async function exportExcel() {
    setExporting(true); setError('');
    try {
      const { data } = await apiClient.get('/admin/invitations/export.xlsx', { params: { search: search || undefined }, responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `undangan-bdg-25th-${new Date().toISOString().slice(0, 10)}.xlsx`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('File Excel undangan berhasil diunduh.');
    } catch { toast.error('Ekspor Excel gagal. Coba lagi.'); }
    finally { setExporting(false); }
  }

  async function copy(value) {
    try { await navigator.clipboard.writeText(value); setCopied(true); toast.success('Link undangan disalin.'); }
    catch { toast.error('Browser tidak mengizinkan salin otomatis. Buka pratinjau lalu salin URL dari bilah alamat.'); }
  }

  function downloadResults() {
    const blob = new Blob(['\uFEFF', invitationResultsCsv(batchResults)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'bdg-link-undangan.csv'; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Daftar link hasil impor berhasil diunduh.');
  }

  return <main className="min-h-screen bdg-luxe-page text-[#f5f0e5]">
    <div className="mx-auto max-w-7xl px-5 py-8 sm:py-12">
      <div className="mb-8"><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#d3ae58]">Administrasi</p><h1 className="mt-2 font-serif text-3xl font-semibold">Undangan</h1><p className="mt-2 text-sm text-[#b7ad98]">Siapkan undangan personal atau impor daftar tamu untuk membuat banyak link sekaligus.</p></div>
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-300/20 bg-rose-300/5 p-3 text-sm text-rose-200">{error}</p>}

      {newLink && <div className="mb-6 rounded-2xl border border-[#d3ae58]/35 bg-[#d3ae58]/[.07] p-5"><p className="font-medium text-[#f0d68e]">Undangan digital siap dibagikan.</p><div className="mt-3 flex flex-col gap-2 sm:flex-row"><a href={newLink} target="_blank" rel="noreferrer" className="rounded-xl border border-[#d3ae58]/40 px-4 py-3 text-center text-sm text-[#f0d68e]">Pratinjau undangan</a><button onClick={() => copy(newLink)} className="rounded-xl bg-[#d3ae58] px-4 py-3 font-semibold text-[#261d0c]">{copied ? 'Link tersalin' : 'Salin link undangan'}</button></div><p className="mt-2 text-xs text-[#9e9279]">Link personal ini hanya ditampilkan setelah dibuat. Simpan atau bagikan sebelum menutup halaman.</p></div>}

      <section className="mb-6 rounded-2xl border border-[#d3ae58]/30 bg-[#201e1b]/90 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-xl"><p className="text-xs font-semibold uppercase tracking-[.18em] text-[#d3ae58]">Undangan massal</p><h2 className="mt-2 font-serif text-xl font-semibold">Impor Excel</h2><p className="mt-2 text-sm leading-6 text-[#b7ad98]">Kolom: <strong className="text-[#e8dfca]">Nama</strong>, <strong className="text-[#e8dfca]">WhatsApp</strong>, <strong className="text-[#e8dfca]">Jumlah</strong>, <strong className="text-[#e8dfca]">Keterangan</strong>, <strong className="text-[#e8dfca]">Pengirim Undangan</strong>. <strong className="text-[#e8dfca]">Jumlah</strong> = berapa orang yang boleh datang dengan undangan itu: 1 berarti tanpa pendamping, 3 berarti tamu + 2 pendamping. WhatsApp, Keterangan, dan Pengirim boleh kosong; kolom lain seperti No diabaikan.</p><a href="/invitations-import-template.xlsx" download className="mt-3 inline-flex text-sm font-medium text-[#e2c779] underline decoration-[#d3ae58]/40 underline-offset-4">Unduh template Excel</a></div>
          <div className="w-full max-w-xl">
            <label className="block text-sm text-[#ded4be]">Pilih file .xlsx atau .csv<input ref={fileInput} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={selectSpreadsheet} className="mt-2 block w-full cursor-pointer rounded-xl border border-[#d3ae58]/25 bg-[#141311] p-3 text-sm text-[#c7bda8] file:mr-3 file:rounded-lg file:border-0 file:bg-[#d3ae58]/15 file:px-3 file:py-2 file:font-medium file:text-[#f0d68e]" /></label>
            <p className="mt-2 text-xs leading-5 text-[#9e9279]">Maksimal 500 baris dan 5 MB. Jumlah 1–{MAX_PARTY_SIZE} orang per undangan. Nomor WhatsApp yang tersimpan sebagai angka otomatis diberi 0 di depan.</p>
            {parsing && <p role="status" className="mt-3 text-sm text-[#e2c779]">Membaca {batchFileName}…</p>}
            {batchRows.length > 0 && <div className="mt-3 max-h-64 overflow-auto rounded-xl border border-[#d3ae58]/15"><table className="w-full min-w-[560px] text-left text-xs"><thead className="sticky top-0 bg-[#29251d] uppercase tracking-wider text-[#d3ae58]"><tr><th className="px-2.5 py-2">Nama</th><th className="px-2.5 py-2">WhatsApp</th><th className="px-2.5 py-2">Jumlah</th><th className="px-2.5 py-2">Keterangan</th><th className="px-2.5 py-2">Pengirim</th></tr></thead><tbody>{batchRows.map((row, index) => <tr key={index} className="border-t border-[#d3ae58]/10 text-[#e8dfca]"><td className="px-2.5 py-2">{row.recipientName}</td><td className="px-2.5 py-2 text-[#b7ad98]">{row.recipientPhone || '—'}</td><td className="px-2.5 py-2 tabular-nums">{row.attendeeLimit}</td><td className="px-2.5 py-2 text-[#b7ad98]">{row.note || '—'}</td><td className="px-2.5 py-2 text-[#b7ad98]">{row.sentBy || '—'}</td></tr>)}</tbody></table></div>}
            {batchRows.length > 0 && <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d3ae58]/25 bg-[#d3ae58]/[.06] p-3"><span className="text-sm text-[#e8dfca]">{batchRows.length} undangan · {batchRows.reduce((sum, row) => sum + row.attendeeLimit, 0)} kursi siap dibuat</span><button type="button" onClick={importBatch} disabled={batchBusy} className="rounded-lg bg-[#d3ae58] px-4 py-2.5 text-sm font-semibold text-[#261d0c] disabled:opacity-50">{batchBusy ? 'Membuat undangan…' : `Buat ${batchRows.length} link`}</button></div>}
            {batchError && <p role="alert" className="mt-3 rounded-lg border border-rose-300/20 bg-rose-300/5 p-3 text-sm text-rose-200">{batchError}</p>}
          </div>
        </div>
      </section>

      {batchResults.length > 0 && <section className="mb-6 rounded-2xl border border-[#d3ae58]/40 bg-[#201e1b]/90 p-5 sm:p-6"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-[#d3ae58]">Simpan sekarang</p><h2 className="mt-1 font-serif text-xl font-semibold">{batchResults.length} link undangan berhasil dibuat</h2><p className="mt-1 text-sm text-[#b7ad98]">URL rahasia hanya tersedia pada hasil ini. Unduh daftar sebelum meninggalkan halaman.</p></div><button onClick={downloadResults} className="shrink-0 rounded-lg bg-[#d3ae58] px-4 py-3 text-sm font-semibold text-[#261d0c]">Unduh semua link (.csv)</button></div><div className="mt-4 max-h-[420px] overflow-auto rounded-xl border border-[#d3ae58]/15"><table className="w-full min-w-[720px] text-left text-sm"><thead className="sticky top-0 bg-[#29251d] text-xs uppercase tracking-wider text-[#d3ae58]"><tr><th className="px-3 py-3">Penerima</th><th className="px-3 py-3">WhatsApp</th><th className="px-3 py-3">Jumlah</th><th className="px-3 py-3">Pengirim</th><th className="px-3 py-3">Kode</th><th className="px-3 py-3">Link</th></tr></thead><tbody>{batchResults.map((item) => <tr key={item.invitationCode} className="border-t border-[#d3ae58]/10"><td className="px-3 py-3">{item.recipientName}</td><td className="px-3 py-3 text-[#b7ad98]">{item.recipientPhone || '—'}</td><td className="px-3 py-3 tabular-nums">{item.attendeeLimit}</td><td className="px-3 py-3 text-[#b7ad98]">{item.sentBy || '—'}</td><td className="px-3 py-3 font-mono text-xs text-[#b7ad98]">{item.invitationCode}</td><td className="px-3 py-3"><div className="flex gap-3"><a href={item.url} target="_blank" rel="noreferrer" className="text-[#e2c779] underline underline-offset-4">Buka</a><button type="button" onClick={() => copy(item.url)} className="text-[#e2c779] underline underline-offset-4">Salin</button></div></td></tr>)}</tbody></table></div></section>}

      <div className="grid gap-6 lg:grid-cols-[minmax(270px,.8fr)_1.5fr]"><form onSubmit={create} className="h-fit rounded-2xl border border-[#d3ae58]/20 bg-[#201e1b]/90 p-5 sm:p-6"><h2 className="font-serif text-lg font-semibold">Buat satu undangan</h2><label className="mt-5 block text-sm text-[#ded4be]">Nama penerima<input required minLength="2" maxLength="120" value={form.recipientName} onChange={(event) => setForm({ ...form, recipientName: event.target.value })} className="staff-input" autoComplete="name" /></label><label className="mt-4 block text-sm text-[#ded4be]">Nomor WhatsApp <span className="text-xs text-[#8d836f]">(opsional)</span><input minLength="6" maxLength="30" value={form.recipientPhone} onChange={(event) => setForm({ ...form, recipientPhone: event.target.value })} className="staff-input" autoComplete="tel" /></label><label className="mt-4 block text-sm text-[#ded4be]">Jumlah orang<select value={form.attendeeLimit} onChange={(event) => setForm({ ...form, attendeeLimit: Number(event.target.value) })} className="staff-input [color-scheme:dark]">{Array.from({ length: MAX_PARTY_SIZE }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{partyLabel(count)}</option>)}</select></label><label className="mt-4 block text-sm text-[#ded4be]">Keterangan <span className="text-xs text-[#8d836f]">(opsional)</span><input maxLength="200" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} className="staff-input" placeholder="Direktur PT …" /></label><label className="mt-4 block text-sm text-[#ded4be]">Pengirim undangan <span className="text-xs text-[#8d836f]">(opsional)</span><input maxLength="80" value={form.sentBy} onChange={(event) => setForm({ ...form, sentBy: event.target.value })} className="staff-input" placeholder="Bu Shandra" /></label><button disabled={busy} className="mt-5 w-full rounded-xl bg-[#d3ae58] px-4 py-3 font-semibold text-[#261d0c] disabled:opacity-50">{busy ? 'Menyiapkan…' : 'Siapkan undangan digital'}</button></form>
        <section id="invitation-list" className="min-w-0 scroll-mt-4 rounded-2xl border border-[#d3ae58]/20 bg-[#201e1b]/90 p-5 sm:p-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><h2 className="font-serif text-lg font-semibold">Semua undangan</h2><p className="mt-1 text-xs text-[#9e9279]">{total ? `${(page - 1) * PAGE_SIZE + 1}–${(page - 1) * PAGE_SIZE + items.length} dari ${total} undangan` : '0 undangan'}</p></div><div className="flex flex-col gap-2 sm:flex-row sm:items-center"><input aria-label="Cari nama atau WhatsApp" placeholder="Cari nama, WhatsApp, kode, pengirim…" value={search} onChange={(event) => setSearch(event.target.value)} className="staff-input mt-0 sm:max-w-xs" /><button type="button" onClick={exportExcel} disabled={exporting} className="shrink-0 rounded-xl border border-[#d3ae58]/45 px-4 py-3 text-sm font-medium text-[#f0d68e] hover:bg-[#d3ae58]/10 disabled:opacity-50">{exporting ? 'Menyiapkan…' : 'Ekspor Excel'}</button></div></div><div className="mt-5 space-y-3">{items.map((item) => <article key={item.id} className="rounded-xl border border-[#d3ae58]/18 p-4"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><Link className="font-medium hover:text-[#f0d68e]" to={`/invitations/${item.id}`}>{item.recipientName}</Link><p className="mt-1 text-sm text-[#b7ad98]">{[item.recipientPhone, item.invitationCode].filter(Boolean).join(' · ')}</p>{(item.note || item.sentBy) && <p className="mt-1 text-xs text-[#b7ad98]">{item.note}{item.note && item.sentBy ? ' · ' : ''}{item.sentBy && <>Pengirim: <span className="text-[#e2c779]">{item.sentBy}</span></>}</p>}<p className="mt-2 text-xs text-[#9e9279]">{item.registeredParticipantCount}/{item.attendeeLimit} orang terdaftar</p></div><div className="flex flex-wrap items-center gap-3"><span className="rounded-full border border-[#d3ae58]/30 px-2.5 py-1 text-xs text-[#e2c779]">{statusLabel[item.status]}</span>{item.url ? <button type="button" onClick={() => copyLink(item)} className="rounded-lg border border-[#d3ae58]/40 px-3 py-1.5 text-xs font-medium text-[#f0d68e] hover:bg-[#d3ae58]/10">{copiedId === item.id ? 'Tersalin ✓' : 'Salin link'}</button> : item.status === 'PENDING' && <button type="button" onClick={() => issueLink(item)} title="Link lama tidak tersimpan" className="rounded-lg border border-dashed border-[#d3ae58]/40 px-3 py-1.5 text-xs text-[#e2c779] hover:bg-[#d3ae58]/10">Buat link</button>}{item.status === 'PENDING' && <button onClick={() => revoke(item)} className="text-xs text-rose-300 hover:text-rose-200">Batalkan</button>}</div></div></article>)}{!items.length && <p className="py-10 text-center text-sm text-[#9e9279]">Belum ada undangan yang cocok.</p>}</div><Pagination page={page} pageCount={Math.max(1, Math.ceil(total / PAGE_SIZE))} onChange={setPage} /></section></div>
    </div>
  </main>;
}
