import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiClient } from '../../../services/apiClient.js';
import { createSocketClient } from '../../../services/socketClient.js';
import { useToastMessage } from '../../../app/Toast.jsx';
import { ScanToPlayQr } from '../../play/ScanToPlay.jsx';

const operatorApi = '/games/seafood-hunter/operator';
const dateTime = (value) => value ? new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export default function SeafoodHunterOperatorPage() {
  const [dashboard, setDashboard] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useToastMessage('error');
  const [notice, setNotice] = useToastMessage('success');

  const load = useCallback(async () => {
    const { data } = await apiClient.get(`${operatorApi}/session`);
    setDashboard(data.data);
  }, []);

  useEffect(() => {
    load().catch((requestError) => setError(requestError.response?.data?.error?.message || 'Data sesi permainan tidak dapat dimuat.'));
    const socket = createSocketClient();
    socket.on('game:started', () => load().catch(() => {}));
    socket.on('game:opened', () => load().catch(() => {}));
    socket.on('game:finished', () => load().catch(() => {}));
    socket.on('game:participant-started', () => load().catch(() => {}));
    socket.on('game:score-updated', () => load().catch(() => {}));
    return () => socket.disconnect();
  }, [load]);

  async function openSession() {
    setBusy(true); setError(''); setNotice('');
    try { await apiClient.post(`${operatorApi}/session/open`); await load(); setNotice('Sesi Seafood Hunter dibuka. Peserta yang sudah check-in dapat mulai bermain.'); }
    catch (requestError) { setError(requestError.response?.data?.error?.message || 'Sesi tidak dapat dibuka.'); }
    finally { setBusy(false); }
  }

  async function closeSession() {
    if (!dashboard?.eventSession?._id) return;
    setBusy(true); setError(''); setNotice('');
    try { await apiClient.post(`${operatorApi}/session/${dashboard.eventSession._id}/close`); await load(); setNotice('Sesi ditutup dan hasil permainan disimpan.'); }
    catch (requestError) { setError(requestError.response?.data?.error?.message || 'Sesi tidak dapat ditutup.'); }
    finally { setBusy(false); }
  }

  const eventSession = dashboard?.eventSession;
  const activePlayers = dashboard?.activePlayers || [];
  const results = dashboard?.results || [];
  const isOpen = eventSession?.status === 'ACTIVE';

  return <main className="min-h-screen bdg-luxe-page px-4 py-8 text-[#f5f0e5] sm:px-7 sm:py-12"><div className="mx-auto max-w-6xl">
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.22em] text-[#d3ae58]">Game Operator</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Seafood Hunter</h1><p className="mt-2 text-sm text-[#b7ad98]">Buka sesi event, pantau peserta, dan tinjau hasil dari server.</p></div><div className="flex items-center gap-3"><span className={`rounded-full border px-3 py-2 text-xs font-semibold ${isOpen ? 'border-emerald-300/20 bg-emerald-300/10 text-emerald-200' : 'border-[#d3ae58]/20 bg-[#d3ae58]/[.06] text-[#b7ad98]'}`}><i className={`mr-2 inline-block size-1.5 rounded-full ${isOpen ? 'bg-emerald-300' : 'bg-[#8d836f]'}`}/>{isOpen ? 'Sesi terbuka' : 'Sesi tertutup'}</span>{isOpen ? <button disabled={busy} onClick={closeSession} className="rounded-xl border border-rose-300/20 bg-rose-300/10 px-4 py-2.5 text-sm font-medium text-rose-100 disabled:opacity-50">{busy ? 'Menyimpan…' : 'Tutup sesi'}</button> : <button disabled={busy} onClick={openSession} className="rounded-xl bg-[#d3ae58] px-4 py-2.5 text-sm font-semibold text-[#211b0d] disabled:opacity-50">{busy ? 'Membuka…' : 'Buka sesi'}</button>}</div></header><section className="mb-6 flex flex-col items-center gap-5 rounded-2xl border border-[#d3ae58]/25 bg-[#201e1b]/90 p-5 sm:flex-row"><ScanToPlayQr size={150} /><div className="text-center sm:text-left"><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#d3ae58]">Akses peserta</p><h2 className="mt-1 font-serif text-xl text-[#f0d68e]">QR “Scan to play”</h2><p className="mt-1 max-w-md text-sm leading-6 text-[#b7ad98]">Peserta memindai QR ini dengan kamera HP untuk masuk ke Seafood Hunter / Quiz Battle. HP harus sudah pernah membuka link undangan atau tiket peserta tersebut. QR yang sama juga tampil di layar panggung Leaderboard.</p><a href="/play/poster" target="_blank" rel="noreferrer" className="mt-3 inline-block rounded-lg border border-[#d3ae58]/45 px-3 py-2 text-xs font-medium text-[#f0d68e] hover:bg-[#d3ae58]/10">Buka poster untuk dicetak ↗</a></div></section>
    {error && <p role="alert" className="mb-5 rounded-xl border border-rose-300/20 bg-rose-300/[.06] p-3 text-sm text-rose-100">{error}</p>}{notice && <p role="status" className="mb-5 rounded-xl border border-[#d3ae58]/15 bg-[#d3ae58]/[.06] p-3 text-sm text-[#f2ebd9]">{notice}</p>}
    <section className="mb-6 grid gap-3 sm:grid-cols-3"><article className="rounded-2xl border border-[#d3ae58]/20 bg-[#201e1b]/90 p-5"><p className="text-xs text-[#9e9279]">Status sesi event</p><p className="mt-2 text-xl font-semibold">{eventSession?.status || 'Belum pernah dibuka'}</p></article><article className="rounded-2xl border border-[#d3ae58]/20 bg-[#201e1b]/90 p-5"><p className="text-xs text-[#9e9279]">Sedang bermain</p><p className="mt-2 text-xl font-semibold tabular-nums">{activePlayers.length}</p></article><article className="rounded-2xl border border-[#d3ae58]/20 bg-[#201e1b]/90 p-5"><p className="text-xs text-[#9e9279]">Hasil tersimpan</p><p className="mt-2 text-xl font-semibold tabular-nums">{results.length}</p></article></section>
    <section className="mb-6 overflow-hidden rounded-2xl border border-[#d3ae58]/20 bg-[#201e1b]/90"><div className="border-b border-[#d3ae58]/15 px-5 py-4"><h2 className="font-semibold">Peserta dalam sesi</h2></div>{activePlayers.length ? <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="text-xs text-[#9e9279]"><tr><th className="px-5 py-3 font-medium">Peserta</th><th className="px-5 py-3 font-medium">Karakter</th><th className="px-5 py-3 font-medium">Status</th><th className="px-5 py-3 font-medium">Skor server</th><th className="px-5 py-3 font-medium">Mulai</th><th className="px-5 py-3 font-medium">Berakhir</th></tr></thead><tbody>{activePlayers.map((session) => <tr key={session._id} className="border-t border-[#d3ae58]/15"><td className="px-5 py-3"><span className="font-medium">{session.participantId?.fullName || 'Peserta'}</span><span className="ml-2 text-xs text-[#9e9279]">{session.participantId?.participantCode}</span></td><td className="px-5 py-3 text-[#c2b9a5]">{session.participantId?.characterId?.name || '—'}</td><td className="px-5 py-3 text-xs text-[#f2ebd9]">{session.status === 'PENDING' ? 'Kalibrasi / countdown' : 'Bermain'}</td><td className="px-5 py-3 font-mono tabular-nums text-[#f2ebd9]">{session.score}</td><td className="px-5 py-3 text-[#b7ad98]">{dateTime(session.startsAt)}</td><td className="px-5 py-3 text-[#b7ad98]">{dateTime(session.endsAt)}</td></tr>)}</tbody></table></div> : <p className="px-5 py-8 text-center text-sm text-[#9e9279]">Tidak ada peserta dalam sesi.</p>}</section>
    <section className="overflow-hidden rounded-2xl border border-[#d3ae58]/20 bg-[#201e1b]/90"><div className="border-b border-[#d3ae58]/15 px-5 py-4"><h2 className="font-semibold">Hasil permainan terbaru</h2><p className="mt-1 text-xs text-[#9e9279]">Nilai bersumber dari event yang divalidasi dan disimpan backend.</p></div>{results.length ? <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="text-xs text-[#9e9279]"><tr><th className="px-5 py-3 font-medium">Peserta</th><th className="px-5 py-3 font-medium">Skor akhir</th><th className="px-5 py-3 font-medium">Tangkapan</th><th className="px-5 py-3 font-medium">Selesai</th></tr></thead><tbody>{results.map((result) => <tr key={result._id} className="border-t border-[#d3ae58]/15"><td className="px-5 py-3"><span className="font-medium">{result.participantId?.fullName || 'Peserta'}</span><span className="ml-2 text-xs text-[#9e9279]">{result.participantId?.participantCode}</span></td><td className="px-5 py-3 font-mono font-bold tabular-nums text-[#f2ebd9]">{result.score}</td><td className="px-5 py-3 text-[#c2b9a5]">{result.catchCount}</td><td className="px-5 py-3 text-[#b7ad98]">{dateTime(result.endedAt)}</td></tr>)}</tbody></table></div> : <p className="px-5 py-8 text-center text-sm text-[#9e9279]">Belum ada hasil permainan.</p>}</section>
    <p className="mt-5 text-xs leading-5 text-[#8d836f]">Status dan skor diperbarui melalui API/Socket.IO setelah tersimpan. Jika koneksi pulih, halaman memuat ulang snapshot backend.</p>
  </div></main>;
}
