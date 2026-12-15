import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiClient } from '../../services/apiClient.js';
import { createSocketClient } from '../../services/socketClient.js';
import { useToastMessage } from '../../app/Toast.jsx';

const number = (value) => (value ?? 0).toLocaleString('id-ID');
const activityLabel = (action) => action.replaceAll('_', ' ').toLocaleLowerCase('id-ID');

const metricColors = {
  blue: 'var(--bdg-gold)',
  green: 'var(--bdg-gold)',
  magenta: 'var(--bdg-gold)',
  orange: 'var(--bdg-gold)',
  red: 'var(--bdg-gold)',
};

function Metric({ label, value, note, accent = 'blue' }) {
  return <article className="bdg-metric rounded-2xl border p-4 sm:p-5" style={{ '--metric-accent': metricColors[accent] || metricColors.blue }}>
    <p className="text-xs font-medium text-[#eee5d0]">{label}</p><p className="bdg-metric-value mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{number(value)}</p>{note && <p className="mt-1 text-xs text-[#b7ad98]">{note}</p>}
  </article>;
}

export default function AdminOverviewPanel() {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useToastMessage('error');
  const [loading, setLoading] = useState(true);
  const [realtime, setRealtime] = useState(false);
  const load = useCallback(async () => {
    setError('');
    try { const { data } = await apiClient.get('/admin/dashboard/overview'); setOverview(data.data); }
    catch (cause) { setError(cause.response?.status === 503 ? 'Database sedang tidak siap. Data ringkasan belum tersedia.' : 'Ringkasan dashboard belum dapat dimuat.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    load();
    const socket = createSocketClient();
    let refreshTimer;
    const refresh = () => { window.clearTimeout(refreshTimer); refreshTimer = window.setTimeout(() => load(), 700); };
    socket.on('connect', () => { setRealtime(true); load(); });
    socket.on('disconnect', () => setRealtime(false));
    ['participant:checked-in', 'game:started', 'game:finished', 'game:score-updated', 'game:participant-joined', 'quiz:session', 'quiz:question', 'quiz:question-closed', 'quiz:finished', 'quiz:answer-count', 'leaderboard:updated', 'draw:prepared', 'draw:ready', 'draw:winner-revealed', 'draw:completed', 'draw:cancelled'].forEach((event) => socket.on(event, refresh));
    const timer = window.setInterval(load, 45_000);
    return () => { socket.disconnect(); window.clearTimeout(refreshTimer); window.clearInterval(timer); };
  }, [load]);

  if (loading && !overview) return <section className="mb-10 rounded-2xl border border-[#d3ae58]/25 bg-[#201e1b] p-6 text-sm text-[#c2b9a5]" aria-live="polite">Mengambil ringkasan dari database…</section>;
  if (error && !overview) return <section className="mb-10 rounded-2xl border border-rose-200/15 bg-rose-300/[.04] p-5"><p role="alert" className="text-sm text-[#f0b7a8]">{error}</p><button onClick={load} className="mt-3 rounded-lg border border-white/10 px-3 py-2 text-xs text-[#eee5d0]">Coba lagi</button></section>;
  if (!overview) return null;

  return <section className="mb-11" aria-label="Ringkasan acara">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#d3ae58]">Ringkasan acara</p><h2 className="mt-1 text-lg font-semibold">Aktivitas tersimpan</h2></div><div className="flex items-center gap-3"><span className={`text-[10px] font-semibold uppercase tracking-wider ${realtime ? 'text-[#d3ae58]' : 'text-[#e2c779]'}`}>{realtime ? 'Realtime aktif' : 'Realtime menyambung'}</span><span className="text-xs text-[#9e9279]">Diperbarui {new Date(overview.generatedAt).toLocaleTimeString('id-ID')}</span><button onClick={load} className="bdg-gold-button rounded-lg px-3 py-2 text-xs font-semibold">Segarkan</button></div></div>
    {error && <p role="status" className="mb-3 rounded-xl bg-amber-200/[.06] p-3 text-xs text-[#e2c779]">Pembaruan terakhir gagal; menampilkan data tersimpan sebelumnya.</p>}
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
      <Metric label="Undangan" value={overview.invitations.total} note={`${number(overview.invitations.pending)} menunggu RSVP`} accent="blue" />
      <Metric label="RSVP hadir" value={overview.invitations.attending} note={`${number(overview.invitations.declined)} tidak hadir`} accent="green" />
      <Metric label="Peserta" value={overview.participants.total} note="Peserta aktif" accent="magenta" />
      <Metric label="Sudah check-in" value={overview.participants.checkedIn} note={`${number(overview.participants.notCheckedIn)} belum hadir`} accent="orange" />
      <Metric label="Peringkat" value={overview.leaderboard.rankedParticipants} note={`${number(overview.leaderboard.totalPoints)} total poin`} accent="red" />
      <Metric label="Peserta eligible" value={overview.leaderboard.eligibleParticipants} note="Hadir dan check-in" accent="blue" />
    </div>
    <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_.9fr]">
      <article className="bdg-panel rounded-2xl border p-5 sm:p-6"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-[.17em] text-[#d3ae58]">Operasi permainan</p><h3 className="mt-1 font-semibold">Status sesi</h3></div><span className="text-xs text-[#b7ad98]">Seafood Hunter + Quiz Battle</span></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#d3ae58]/15 bg-[#191816] p-4"><p className="text-xs text-[#9e9279]">Seafood Hunter</p><p className="mt-2 font-medium">{overview.games.seafoodHunter.activeSession?.status === 'ACTIVE' ? 'Sesi event aktif' : overview.games.seafoodHunter.activeSession ? 'Sesi menunggu' : 'Tidak ada sesi aktif'}</p><p className="mt-1 text-xs text-[#9e9279]">{number(overview.games.seafoodHunter.acceptedResults)} hasil tervalidasi · {number(overview.games.seafoodHunter.completedSessions)} sesi selesai</p></div>
          <div className="rounded-xl border border-[#d3ae58]/15 bg-[#191816] p-4"><p className="text-xs text-[#9e9279]">Quiz Battle</p><p className="mt-2 font-medium">{overview.games.quiz.activeSession?.title || 'Tidak ada sesi aktif'}</p><p className="mt-1 text-xs text-[#9e9279]">{overview.games.quiz.activeSession ? `${overview.games.quiz.activeSession.status} · pertanyaan ${overview.games.quiz.activeSession.currentQuestion}/${overview.games.quiz.activeSession.questionCount}` : `${number(overview.games.quiz.results)} hasil · ${number(overview.games.quiz.completedSessions)} sesi selesai`}</p></div>
        </div>
      </article>
      <article className="rounded-2xl border border-[#d3ae58]/45 bg-gradient-to-br from-[#30291b] to-[#201e1b] p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.17em] text-[#e2c779]">Lucky Draw</p><h3 className="mt-1 font-semibold">Status hadiah terbaru</h3></div><Link to="/admin/lucky-draw" className="text-xs font-semibold text-[#e2c779] hover:text-[#f2ebd9]">Kelola →</Link></div><p className="mt-5 text-lg font-medium">{overview.luckyDraw?.prizeName || 'Belum ada undian'}</p><p className="mt-1 text-sm text-[#b7ad98]">{overview.luckyDraw ? `${overview.luckyDraw.status.replaceAll('_', ' ')} · hadiah #${overview.luckyDraw.sequenceNumber}` : 'Undian akan muncul setelah dipersiapkan.'}</p><Link to="/stage" className="mt-5 inline-flex rounded-lg border border-[#f59a24]/55 px-3 py-2 text-xs font-semibold text-[#e2c779] hover:bg-[#f59a24]/10">Pusat layar panggung ↗</Link></article>
    </div>
    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <article className="bdg-panel rounded-2xl border p-5 sm:p-6"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.17em] text-[#e2c779]">Leaderboard</p><h3 className="mt-1 font-semibold">Lima peringkat teratas</h3></div><Link to="/admin/leaderboard" className="text-xs text-[#e2c779]">Lihat semua →</Link></div>{overview.leaderboard.top.length ? <ol className="mt-4 space-y-2">{overview.leaderboard.top.map((row) => <li key={row.rank} className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 rounded-xl border border-[#d3ae58]/20 bg-[#d3ae58]/[.06] px-3 py-2.5"><span className="font-mono text-sm text-[#e2c779]">{String(row.rank).padStart(2, '0')}</span><span className="min-w-0 truncate text-sm">{row.displayName}<small className="ml-2 text-xs text-[#b7ad98]">{row.characterName}</small></span><b className="font-mono text-sm">{number(row.totalScore)}</b></li>)}</ol> : <p className="mt-5 text-sm text-[#b7ad98]">Belum ada hasil yang memenuhi syarat peringkat.</p>}</article>
      <article className="bdg-panel rounded-2xl border p-5 sm:p-6"><div><p className="text-xs font-semibold uppercase tracking-[.17em] text-[#e2c779]">Audit</p><h3 className="mt-1 font-semibold">Aktivitas terbaru</h3></div>{overview.recentActivity.length ? <ol className="mt-4 space-y-3">{overview.recentActivity.map((item, index) => <li key={`${item.action}-${item.createdAt}-${index}`} className="flex items-start justify-between gap-3 border-t border-[#d3ae58]/15 pt-3"><div className="min-w-0"><p className="text-sm capitalize text-[#eee5d0]">{activityLabel(item.action)}</p><p className="mt-1 truncate text-xs text-[#b7ad98]">{item.actorName}{item.actorRole ? ` · ${item.actorRole.replaceAll('_', ' ')}` : ''}</p></div><time className="shrink-0 text-xs text-[#b7ad98]">{new Date(item.createdAt).toLocaleTimeString('id-ID')}</time></li>)}</ol> : <p className="mt-5 text-sm text-[#b7ad98]">Belum ada aktivitas yang tercatat.</p>}</article>
    </div>
  </section>;
}
