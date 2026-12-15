import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { createSocketClient } from '../../services/socketClient.js';
import { StageBackdrop, StageHeader } from '../stage/StageChrome.jsx';
import { characterEmoji } from '../public/characterArt.jsx';
import DrawBubbles from './DrawBubbles.jsx';
import DrawCelebration from './DrawCelebration.jsx';

// Same emoji per character as the invitation and the leaderboard.
function icon(name = '') {
  const emoji = characterEmoji({ name });
  if (emoji !== '🌊') return emoji;
  const s = name.toLowerCase(); if (s.includes('crab') || s.includes('kepiting')) return '🦀'; if (s.includes('shrimp') || s.includes('udang')) return '🦐'; if (s.includes('lobster')) return '🦞'; if (s.includes('shell') || s.includes('kerang')) return '🐚'; return '🐟';
}
// The winner's own photo when they added one, otherwise their character.
function WinnerAvatar({ winner }) {
  const [failed, setFailed] = useState(false);
  if (winner.photoUrl && !failed) return <img src={winner.photoUrl} alt="" className="h-full w-full object-cover" onError={() => setFailed(true)} />;
  return icon(winner.character);
}

export default function DrawStagePage() {
  const [state, setState] = useState(null); const [online, setOnline] = useState(false); const [error, setError] = useState(''); const [fullscreen, setFullscreen] = useState(false); const [pulse, setPulse] = useState(false); const pulseTimer = useRef(null);
  const load = useCallback(async () => { const { data } = await apiClient.get('/stage/lucky-draw/state'); setState(data.data); setError(''); }, []);
  useEffect(() => { load().catch(() => setError('Layar undian belum dapat dimuat.')); const socket = createSocketClient(); const sync = () => load().catch(() => {}); socket.on('connect', () => { setOnline(true); sync(); }); socket.on('disconnect', () => setOnline(false)); socket.on('draw:animation-start', (event) => { setPulse(true); clearTimeout(pulseTimer.current); pulseTimer.current = setTimeout(() => setPulse(false), 1800); if (event?.id) sync(); }); ['draw:prepared','draw:ready','draw:winner-revealed','draw:completed','draw:cancelled'].forEach((name) => socket.on(name, sync)); const photoRefresh = window.setInterval(sync, 4 * 60_000); return () => { window.clearInterval(photoRefresh); clearTimeout(pulseTimer.current); socket.disconnect(); }; }, [load]);
  const draw = state?.activeDraw; const revealed = Boolean(draw?.winner && ['REVEALED','COMPLETED'].includes(draw.status));
  // When the operator presses Open Gift, the box bursts open first (about 1.6 s) and only
  // then the winner card appears with fireworks and confetti.
  const winnerCardRef = useRef(null);
  const [opening, setOpening] = useState(false);
  const previousStatus = useRef(null);
  useEffect(() => {
    const previous = previousStatus.current;
    previousStatus.current = draw?.status ?? null;
    if (previous === 'WINNER_LOCKED' && revealed && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setOpening(true);
  }, [draw?.status, revealed]);
  useEffect(() => {
    if (!opening) return undefined;
    const timer = window.setTimeout(() => setOpening(false), 1600);
    return () => window.clearTimeout(timer);
  }, [opening]);
  const showWinner = revealed && !opening;
  async function toggleFullscreen() { try { if (!document.fullscreenElement) { await document.documentElement.requestFullscreen(); setFullscreen(true); } else { await document.exitFullscreen(); setFullscreen(false); } } catch { setError('Fullscreen tidak tersedia pada browser ini.'); } }
  return <main className="stage-gold relative min-h-screen overflow-hidden  text-[#f5f0e5]"><StageBackdrop />{opening && <div className="gift-flash" aria-hidden="true" />}{showWinner && <DrawCelebration anchorRef={winnerCardRef} />}{draw && !revealed && <DrawBubbles pool={draw.displayPool} icon={icon} suspense={draw.status === 'WINNER_LOCKED'} />}<StageHeader subtitle="Lucky Draw · Prize Reveal" connected={online} fullscreen={fullscreen} onToggleFullscreen={toggleFullscreen} />
  <section className="relative z-10 mx-auto flex min-h-[78vh] max-w-[1500px] flex-col items-center justify-center px-4 pb-10 text-center sm:px-10"><p className="text-xs font-bold uppercase tracking-[.38em] text-[#d3ae58]/80">{draw?.prize?.category || 'Momen penuh kejutan'}</p><h1 className="mt-3 text-3xl font-black tracking-tight text-[#f2ebd9] drop-shadow sm:text-5xl lg:text-6xl">{draw?.prize?.name || 'Lucky Draw'}</h1>{error && <p role="alert" className="mt-6 rounded-xl bg-red-400/10 px-4 py-3 text-sm text-red-100">{error}</p>}
  {!draw ? <div className="mt-16"><div className="text-8xl">🎁</div><p className="mt-6 text-lg text-[#c2b9a5]">Undian berikutnya akan segera dimulai</p></div> : opening ? <div className="gift-stage is-opening mt-8"><span className="gift-rays" aria-hidden="true" /><span className="gift-halo" aria-hidden="true" /><div className="gift-wrap grid size-48 place-items-center rounded-[2.5rem] border border-[#d3ae58]/30 bg-gradient-to-br from-[#d3ae58]/25 via-[#d3ae58]/10 to-[#f0d68e]/20 text-[6rem] sm:size-60 sm:text-[8rem]" aria-label="Kotak hadiah dibuka"><span className="gift-emoji">🎁</span></div></div> : showWinner ? <div ref={winnerCardRef} className="winner-reveal mt-10 w-full max-w-3xl rounded-[2rem] border border-[#d3ae58]/40 bg-[#14120f]/80 backdrop-blur-sm bg-gradient-to-br from-[#d3ae58]/[.14] via-[#d3ae58]/[.06] to-transparent p-7 shadow-[0_0_100px_rgba(211,174,88,.22)] sm:p-12"><div className="text-sm font-bold uppercase tracking-[.3em] text-[#f0d68e]">Selamat kepada pemenang</div><div className="mx-auto mt-7 grid size-28 place-items-center overflow-hidden rounded-full border-2 border-[#d3ae58]/60 bg-[#d3ae58]/[.08] text-6xl shadow-[0_0_40px_rgba(211,174,88,.35)] sm:size-44 sm:text-7xl"><WinnerAvatar winner={draw.winner} /></div><h2 className="mt-6 break-words text-3xl font-black text-[#f5f0e5] sm:text-5xl">{draw.winner.name}</h2><p className="mt-3 text-sm text-[#c2b9a5]">{draw.winner.character || 'Peserta BDG Anniversary Experience'}</p><div className="mx-auto mt-8 h-px max-w-xs bg-gradient-to-r from-transparent via-[#d3ae58]/50 to-transparent"/><p className="mt-5 text-xl font-semibold text-[#f2ebd9]">🎉 Selamat! 🎉</p></div> : <><div className={`gift-stage mt-8 ${draw.status === 'WINNER_LOCKED' ? 'is-suspense' : pulse ? 'is-pulse' : ''}`}><span className="gift-rays" aria-hidden="true" /><span className="gift-halo" aria-hidden="true" />{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="gift-spark" style={{ '--spark-i': i }} aria-hidden="true">✦</span>)}<div className="gift-wrap grid size-48 place-items-center rounded-[2.5rem] border border-[#d3ae58]/30 bg-gradient-to-br from-[#d3ae58]/25 via-[#d3ae58]/10 to-[#f0d68e]/20 text-[6rem] shadow-[0_25px_100px_rgba(211,174,88,.22)] sm:size-60 sm:text-[8rem]" aria-label="Kotak hadiah"><span className="gift-emoji">🎁</span></div></div><p className="mt-6 text-lg font-semibold text-[#f2ebd9] sm:text-2xl">{draw.status === 'WINNER_LOCKED' ? 'Siapakah pemenangnya?' : draw.status === 'READY' ? 'Undian segera dimulai' : 'Bersiap untuk kejutan berikutnya'}</p><p className="mt-2 text-sm text-[#c2b9a5]">{draw.status === 'WINNER_LOCKED' ? 'Hadiah akan dibuka sebentar lagi…' : 'Semua peserta yang tampil memenuhi syarat undian'}</p>{draw.displayPool?.length > 0 && <p className="mt-6 text-xs font-semibold uppercase tracking-[.3em] text-[#d3ae58]/80">{draw.displayPool.length} peserta ikut undian</p>}</>}
  <div className="mt-10 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.32em] text-[#9e9279]"><span className="size-1 rounded-full bg-[#d3ae58]/50"/>BDG Anniversary Experience<span className="size-1 rounded-full bg-[#d3ae58]/50"/></div></section>
  <style>{`@keyframes gift-breathe{0%,100%{transform:scale(1) rotate(-1deg);filter:drop-shadow(0 0 10px rgba(251,191,36,.1))}50%{transform:scale(1.055) rotate(1deg);filter:drop-shadow(0 0 32px rgba(251,191,36,.42))}}@keyframes reveal-in{0%{opacity:0;transform:translateY(28px) scale(.86)}70%{transform:translateY(-5px) scale(1.02)}100%{opacity:1;transform:translateY(0) scale(1)}}.winner-reveal{animation:reveal-in .75s cubic-bezier(.2,.8,.2,1) both}@media(prefers-reduced-motion:reduce){.winner-reveal{animation:none}}`}</style></main>;
}
