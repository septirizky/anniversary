import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { createSocketClient } from '../../services/socketClient.js';
import { StageBackdrop, StageHeader } from '../stage/StageChrome.jsx';
import { characterEmoji } from '../public/characterArt.jsx';

function fallbackIcon(name = '') { const value = name.toLowerCase(); if (value.includes('crab')) return '🦀'; if (value.includes('lobster')) return '🦞'; if (value.includes('shrimp') || value.includes('udang')) return '🦐'; if (value.includes('shell') || value.includes('kerang')) return '🐚'; return '🐟'; }
const iconFor = (name) => { const emoji = characterEmoji({ name }); return emoji === '🌊' ? fallbackIcon(name) : emoji; };
// The guest's own photo when they added one, otherwise their character.
function Avatar({ row, small = false }) {
  const [failed, setFailed] = useState(false);
  const photo = row.photoUrl && !failed;
  return <span className={`lb-avatar ${small ? 'is-small' : ''} ${photo ? 'has-photo' : ''}`} aria-hidden="true">
    {photo ? <img src={row.photoUrl} alt="" onError={() => setFailed(true)} /> : iconFor(row.characterName)}
  </span>;
}
const points = (value) => Number(value || 0).toLocaleString('id-ID');
const MEDAL = { 1: 'is-gold', 2: 'is-silver', 3: 'is-bronze' };

// Top 3 on a podium (2nd left, 1st centre and tallest, 3rd right); an empty step keeps its place.
function Podium({ rows }) {
  const byRank = new Map(rows.map((row) => [row.rank, row]));
  return <div className="lb-podium" role="list" aria-label="Juara 1 sampai 3">
    {[2, 1, 3].map((rank) => {
      const row = byRank.get(rank);
      return <div key={rank} role="listitem" className={`lb-podium-place ${MEDAL[rank]}`} style={row ? { viewTransitionName: `leaderboard-${row.participantId}` } : undefined}>
        {row ? <div className="lb-podium-person">
          {rank === 1 && <span className="lb-crown" aria-hidden="true">👑</span>}
          <Avatar row={row} />
          <h2 className="lb-podium-name">{row.displayName}</h2>
          <p className="lb-podium-character">{row.characterName || 'Karakter seafood'}</p>
          <p className="lb-podium-score"><b>{points(row.totalScore)}</b> PTS</p>
          <p className="lb-podium-split">Seafood {points(row.seafoodHunterScore)} · Quiz {points(row.quizBattleScore)}</p>
        </div> : <div className="lb-podium-person is-empty"><span className="lb-avatar" aria-hidden="true">?</span><p className="lb-podium-character">Belum ada</p></div>}
        <div className="lb-step"><span>{rank}</span></div>
      </div>;
    })}
  </div>;
}

function RankTable({ rows }) {
  if (!rows.length) return null;
  return <table className="lb-table">
    <thead><tr><th scope="col">#</th><th scope="col">Peserta</th><th scope="col">Seafood Hunter</th><th scope="col">Quiz Battle</th><th scope="col">Total</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.participantId} style={{ viewTransitionName: `leaderboard-${row.participantId}` }}>
      <td className="lb-rank">{String(row.rank).padStart(2, '0')}</td>
      <td><div className="lb-person"><Avatar row={row} small /><div className="min-w-0"><b>{row.displayName}</b><small>{row.characterName || 'Karakter seafood'}</small></div></div></td>
      <td className="lb-num">{points(row.seafoodHunterScore)}</td>
      <td className="lb-num">{points(row.quizBattleScore)}</td>
      <td className="lb-num lb-total">{points(row.totalScore)}</td>
    </tr>)}</tbody>
  </table>;
}

export default function LeaderboardStagePage() {
  const [snapshot, setSnapshot] = useState(null); const [connected, setConnected] = useState(false); const [fullscreen, setFullscreen] = useState(false); const [error, setError] = useState('');
  const load = useCallback(async () => { const { data } = await apiClient.get('/leaderboard/stage/top10'); const update = () => { setSnapshot(data.data); setError(''); }; if (document.startViewTransition) document.startViewTransition(update); else update(); }, []);
  useEffect(() => { load().catch(() => setError('Leaderboard belum dapat dimuat.')); const socket = createSocketClient(); const sync = () => load().catch(() => {}); socket.on('connect', () => { setConnected(true); sync(); }); const photoRefresh = window.setInterval(sync, 4 * 60_000); socket.on('disconnect', () => setConnected(false)); socket.on('leaderboard:updated', sync); return () => { window.clearInterval(photoRefresh); socket.disconnect(); }; }, [load]);
  async function toggleFullscreen() { try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); else await document.exitFullscreen(); setFullscreen(Boolean(document.fullscreenElement)); } catch { setError('Mode fullscreen tidak tersedia pada browser ini.'); } }
  const rows = snapshot?.top10 || [];

  return <main className="stage-gold min-h-screen overflow-hidden px-5 py-6 text-[#f5f0e5] md:px-10 md:py-8"><StageBackdrop /><StageHeader subtitle="Leaderboard · Live stage" connected={connected} fullscreen={fullscreen} onToggleFullscreen={toggleFullscreen} />
    <style>{`::view-transition-old(root),::view-transition-new(root){animation-duration:420ms}::view-transition-group(*){animation-duration:650ms}`}</style>
    <section className="relative mx-auto mt-2 max-w-[1300px]">
      <div className="mb-2 flex items-end justify-between"><div><p className="text-xs font-semibold uppercase tracking-[.3em] text-[#d3ae58]">Peringkat peserta</p><h1 className="mt-1 text-3xl font-semibold md:text-5xl">Top 10</h1></div><span className="text-xs text-[#9e9279]">{snapshot?.totalRanked ?? 0} peserta · diperbarui {snapshot?.generatedAt ? new Date(snapshot.generatedAt).toLocaleTimeString('id-ID') : '—'}</span></div>
      {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200/20 bg-rose-300/[.05] p-4 text-rose-100">{error}</p>}
      {rows.length ? <>
        <Podium rows={rows.filter((row) => row.rank <= 3)} />
        <RankTable rows={rows.filter((row) => row.rank > 3)} />
      </> : !error && <div className="grid min-h-[55vh] place-items-center rounded-3xl border border-dashed border-[#d3ae58]/25 text-center"><div><span className="text-5xl">🐠</span><p className="mt-4 text-lg font-medium">Belum ada skor yang tercatat</p><p className="mt-2 text-sm text-[#9e9279]">Peringkat akan muncul setelah hasil permainan tersimpan.</p></div></div>}
      <p className="mt-3 text-center text-[11px] uppercase tracking-[.22em] text-[#8d836f]">BDG Anniversary Experience · Live standings</p>
    </section></main>;
}
