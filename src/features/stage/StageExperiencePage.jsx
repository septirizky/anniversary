import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/great-vibes/400.css';
import '@fontsource/poppins/400.css';
import InviteCoverFireworks from '../public/InviteCoverFireworks.jsx';
import { GoldFrame } from '../public/InvitationPages.jsx';
import { GoldDustCanvas } from './StageChrome.jsx';
import { Link } from 'react-router';
import { apiClient } from '../../services/apiClient.js';
import { createSocketClient } from '../../services/socketClient.js';
import { useToast } from '../../app/Toast.jsx';

const screens = {
  QUIZ: lazy(() => import('../quiz/QuizStagePage.jsx')),
  LEADERBOARD: lazy(() => import('../leaderboard/LeaderboardStagePage.jsx')),
  LUCKY_DRAW: lazy(() => import('../draws/DrawStagePage.jsx')),
};
const choices = [
  { id: 'WELCOME', label: 'Welcome', icon: '✦', note: 'Tampilan pembuka acara' },
  { id: 'QUIZ', label: 'Quiz Battle', icon: '◈', note: 'Pertanyaan dan countdown live' },
  { id: 'LEADERBOARD', label: 'Leaderboard', icon: '↗', note: 'Peringkat Top 10' },
  { id: 'LUCKY_DRAW', label: 'Lucky Draw', icon: '🎁', note: 'Animasi hadiah dan reveal' },
];

// Opening screen for the venue display, in the invitation's gold-on-black style.
export function WelcomeScreen() {
  const logoRef = useRef(null);
  return <main className="stage-welcome relative grid min-h-screen place-items-center overflow-hidden px-6 text-[#f5f0e5]">
    <GoldFrame />
    <GoldDustCanvas count={110} />
    <InviteCoverFireworks anchorRef={logoRef} mode="stage" />
    <section className="relative z-[3] max-w-5xl text-center">
      <p className="stage-welcome-eyebrow">Bandar Djakarta</p>
      <span className="stage-welcome-logo-wrap"><img ref={logoRef} className="stage-welcome-logo" src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" width="1004" height="565" /></span>
      <h1 className="stage-welcome-title"><span className="invite-gold-text">Anniversary</span> <em className="invite-gold-text">Experience</em></h1>
      <img className="stage-welcome-divider" src="/invitation/divider.webp" alt="" aria-hidden="true" />
      <p className="stage-welcome-tagline">Merayakan perjalanan, kebersamaan, dan cerita berikutnya.</p>
      <p className="stage-welcome-note"><span aria-hidden="true">✦</span>Selamat menikmati acara<span aria-hidden="true">✦</span></p>
    </section>
  </main>;
}

export default function StageExperiencePage() {
  const toast = useToast();
  const [activeView, setActiveView] = useState('WELCOME');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(false);
  const [error, setError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const load = useCallback(async () => {
    try { const { data } = await apiClient.get('/stage/experience'); setActiveView(data.data.activeView); setUpdatedAt(data.data.updatedAt); setError(''); }
    catch (cause) { setError(cause.response?.status === 403 ? 'Kontrol panggung hanya tersedia untuk Admin dan Stage Operator.' : 'Status layar panggung tidak dapat dimuat.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    load();
    const socket = createSocketClient();
    socket.on('connect', () => { setOnline(true); load(); });
    socket.on('disconnect', () => setOnline(false));
    socket.on('stage:view-changed', (state) => { setActiveView(state.activeView); setUpdatedAt(state.updatedAt); });
    const syncFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => { socket.disconnect(); document.removeEventListener('fullscreenchange', syncFullscreen); };
  }, [load]);

  async function selectView(view) {
    if (view === activeView || busy) return;
    setBusy(true); setError('');
    try { const { data } = await apiClient.patch('/stage/experience', { activeView: view }); setActiveView(data.data.activeView); setUpdatedAt(data.data.updatedAt); if (!document.fullscreenElement) toast.success(`Layar panggung: ${choices.find((choice) => choice.id === view)?.label || view}`); }
    catch (cause) { const message = cause.response?.data?.error?.message || 'Perubahan layar gagal. Muat ulang status dari server.'; setError(message); if (!document.fullscreenElement) toast.error(message); await load(); }
    finally { setBusy(false); }
  }
  // Keyboard / presentation clicker: → ↓ PageDown Space = next screen, ← ↑ PageUp = previous,
  // 1–4 = jump to a screen, F = fullscreen. Works in fullscreen, where the panel is hidden.
  const [switchHint, setSwitchHint] = useState(null);
  const hintTimer = useRef(0);
  const viewRef = useRef(activeView);
  viewRef.current = activeView;
  const selectRef = useRef(selectView);
  selectRef.current = selectView;
  const fullscreenRef = useRef(toggleFullscreen);
  fullscreenRef.current = toggleFullscreen;
  useEffect(() => {
    const onKey = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const index = choices.findIndex((choice) => choice.id === viewRef.current);
      let next = null;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(event.key)) next = (index + 1) % choices.length;
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key)) next = (index - 1 + choices.length) % choices.length;
      else if (/^[1-9]$/.test(event.key) && Number(event.key) <= choices.length) next = Number(event.key) - 1;
      else if (event.key === 'f' || event.key === 'F') { event.preventDefault(); void fullscreenRef.current(); return; }
      if (next === null) return;
      event.preventDefault();
      const choice = choices[next];
      setSwitchHint(choice);
      window.clearTimeout(hintTimer.current);
      hintTimer.current = window.setTimeout(() => setSwitchHint(null), 1600);
      void selectRef.current(choice.id);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); window.clearTimeout(hintTimer.current); };
  }, []);

  async function toggleFullscreen() {
    try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); else await document.exitFullscreen(); setFullscreen(Boolean(document.fullscreenElement)); }
    catch { setError('Mode fullscreen tidak tersedia pada browser ini.'); }
  }

  if (loading) return <div className="grid min-h-screen place-items-center bg-[#171615] text-sm text-[#b7ad98]">Memulihkan tampilan panggung…</div>;
  const ActiveScreen = screens[activeView];
  return <div className="relative min-h-screen bg-[#171615]">
    {activeView === 'WELCOME' ? <WelcomeScreen/> : <Suspense fallback={<div className="grid min-h-screen place-items-center text-sm text-[#b7ad98]">Memuat tampilan live…</div>}><ActiveScreen/></Suspense>}
    {switchHint && <div key={switchHint.id} className="stage-switch-hint" role="status"><span>{switchHint.icon}</span>{switchHint.label}</div>}
    {!fullscreen && <aside className="fixed bottom-4 left-1/2 z-[100] w-[min(96vw,920px)] -translate-x-1/2 rounded-2xl border border-[#d3ae58]/30 bg-[#171615]/95 p-3 text-[#f5f0e5] shadow-[0_16px_70px_rgba(0,0,0,.5)] backdrop-blur-xl sm:bottom-6 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d3ae58]/15 pb-3">
        <div className="flex items-center gap-2"><span className={`size-2 rounded-full ${online ? 'bg-emerald-300' : 'bg-[#d3ae58]'}`}/><span className="text-xs font-semibold">Pusat panggung</span><span className="hidden text-[11px] text-[#9e9279] sm:inline">· {online ? 'Tersinkron' : 'Menghubungkan ulang'}</span></div>
        <div className="flex items-center gap-2"><span className="hidden text-[10px] text-[#9e9279] md:inline">{updatedAt ? `Tersimpan ${new Date(updatedAt).toLocaleTimeString('id-ID')}` : 'Status awal'}</span><button onClick={toggleFullscreen} className="rounded-lg border border-[#d3ae58]/30 px-3 py-1.5 text-[11px] text-[#e7ddc5] hover:border-[#f0d68e]/60">{fullscreen ? 'Keluar layar penuh' : 'Layar penuh'}</button><Link to="/dashboard" className="rounded-lg px-2 py-1.5 text-[11px] text-[#9e9279] hover:text-[#f0d68e]">Dashboard</Link></div>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-rose-200">{error}</p>}
      <nav className="mt-3 grid grid-cols-4 gap-2" aria-label="Pilih tampilan panggung">{choices.map((choice) => <button key={choice.id} disabled={busy} onClick={() => selectView(choice.id)} aria-pressed={activeView === choice.id} className={`min-w-0 rounded-xl border px-2 py-2 text-left transition sm:px-3 sm:py-2.5 ${activeView === choice.id ? 'border-[#d3ae58]/60 bg-[#d3ae58]/[.14] text-[#f0d68e]' : 'border-[#d3ae58]/15 bg-[#d3ae58]/[.03] text-[#b7ad98] hover:border-[#d3ae58]/40 hover:text-[#f2ebd9]'} disabled:opacity-50`}><span className="flex items-center gap-1.5 text-xs font-semibold sm:gap-2"><span>{choice.icon}</span><span className="truncate">{choice.label}</span></span><small className="mt-1 hidden truncate text-[10px] text-[#8d836f] sm:block">{choice.note}</small></button>)}</nav>
      <p className="mt-2 hidden text-center text-[10px] text-[#8d836f] sm:block">Keyboard: ← → pindah layar · 1–4 langsung ke layar · F layar penuh (juga berlaku saat layar penuh)</p>
    </aside>}
  </div>;
}
