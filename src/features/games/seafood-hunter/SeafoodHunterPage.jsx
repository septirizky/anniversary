import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { AimingController } from './AimingController.js';
import { apiClient } from '../../../services/apiClient.js';
import './seafood-hunter.css';
import { invitationPathFor } from '../../play/participantDevice.js';

const tokenStorageKey = 'bdg.participantAccessToken';

async function requestCamera(videoElement, onStream) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('CAMERA_UNSUPPORTED');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
  if (!onStream(stream)) { stream.getTracks().forEach((track) => track.stop()); throw new Error('PAGE_CLOSED'); }
  try { videoElement.srcObject = stream; await videoElement.play(); return stream; }
  catch (error) { stream.getTracks().forEach((track) => track.stop()); videoElement.srcObject = null; throw error; }
}

function cameraMessage(error) {
  if (error?.message === 'CAMERA_UNSUPPORTED') return 'Browser ini belum mendukung kamera. Kamu tetap dapat bermain dengan latar laut.';
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'Izin kamera ditolak. Izinkan kamera dari pengaturan browser atau lanjutkan dengan latar laut.';
  if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') return 'Kamera tidak ditemukan. Permainan dapat dilanjutkan dengan latar laut.';
  if (error?.name === 'NotReadableError') return 'Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut atau lanjutkan dengan latar laut.';
  return 'Kamera belum bisa dinyalakan. Permainan dapat dilanjutkan tanpa kamera.';
}

function playTone(kind) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass(); const oscillator = context.createOscillator(); const gain = context.createGain();
    oscillator.type = 'sine'; oscillator.frequency.setValueAtTime(kind === 'catch' ? 760 : 260, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(kind === 'catch' ? 1120 : 190, context.currentTime + 0.12);
    gain.gain.setValueAtTime(0.12, context.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.16);
    oscillator.connect(gain); gain.connect(context.destination); oscillator.start(); oscillator.stop(context.currentTime + 0.17); oscillator.onended = () => void context.close();
  } catch { /* Audio is optional; visual feedback still communicates the result. */ }
}

function formatSeconds(value) { return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`; }

// What to tell the guest when the game cannot be played right now.
const GAME_STATUS_TEXT = {
  NOT_STARTED: { title: 'Game belum dimulai', detail: 'Seafood Hunter belum dibuka oleh panitia. Tetap di halaman ini — tombol mulai aktif sendiri begitu game dibuka.', button: 'Game belum dimulai' },
  ENDED: { title: 'Sesi game sudah berakhir', detail: 'Terima kasih sudah ikut bermain! Skor tertinggi Anda sudah tersimpan. Lihat peringkatnya di layar Leaderboard.', button: 'Sesi sudah berakhir' },
  NOT_CHECKED_IN: { title: 'Belum check-in', detail: 'Game bisa dimainkan setelah undangan Anda dipindai di meja check-in.', button: 'Belum check-in' },
};

export default function SeafoodHunterPage() {
  const stageRef = useRef(null); const videoRef = useRef(null); const mountedRef = useRef(true);
  const engineRef = useRef(null); const streamRef = useRef(null); const controllerRef = useRef(null);
  const endAtRef = useRef(null); const serverOffsetRef = useRef(0); const sessionIdRef = useRef(null); const tokenRef = useRef('');
  const startsAtRef = useRef(null); const resultsEndsAtRef = useRef(null);
  const pendingTargetsRef = useRef(null);
  const feedbackTimerRef = useRef(null);
  const entryLoadRef = useRef(null);
  const [engineReady, setEngineReady] = useState(false); const [engineError, setEngineError] = useState('');
  const [phase, setPhase] = useState('LOADING'); const [cameraOn, setCameraOn] = useState(false); const [cameraError, setCameraError] = useState('');
  const [sensorAvailable, setSensorAvailable] = useState(false); const [inputMode, setInputMode] = useState('TOUCH');
  const [remaining, setRemaining] = useState(0); const [score, setScore] = useState(0); const [catches, setCatches] = useState(0);
  const [setupRemaining, setSetupRemaining] = useState(0); const [resultsRemaining, setResultsRemaining] = useState(0);
  const [countdownSeconds, setCountdownSeconds] = useState(10);
  const [feedback, setFeedback] = useState(null); const [error, setError] = useState(''); const [networkState, setNetworkState] = useState('ONLINE');
  const [gameAvailable, setGameAvailable] = useState(false); const [eventStatus, setEventStatus] = useState(null); const [loading, setLoading] = useState(true);

  const authConfig = useCallback(() => ({ headers: { Authorization: `Participant ${tokenRef.current}` } }), []);
  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(async () => {
    if (!mountedRef.current) return false;
    setCameraError('');
    try {
      const stream = await requestCamera(videoRef.current, (value) => { if (!mountedRef.current) return false; streamRef.current = value; return true; });
      if (!mountedRef.current) { stream.getTracks().forEach((track) => track.stop()); return false; }
      streamRef.current = stream; setCameraOn(true); return true;
    } catch (cameraError) {
      streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      if (mountedRef.current) { setCameraOn(false); setCameraError(cameraMessage(cameraError)); }
      return false;
    }
  }, []);

  const applySession = useCallback((session, serverNow = new Date().toISOString()) => {
    if (!session?.id) return false;
    serverOffsetRef.current = Date.parse(serverNow) - Date.now();
    startsAtRef.current = Date.parse(session.startsAt);
    endAtRef.current = Date.parse(session.endsAt);
    resultsEndsAtRef.current = session.resultsEndsAt ? Date.parse(session.resultsEndsAt) : null;
    sessionIdRef.current = session.id;
    setCountdownSeconds(session.countdownSeconds || 10);
    setScore(session.score || 0); setCatches(session.catchCount || 0);
    setRemaining(Math.max(0, Math.ceil((endAtRef.current - (Date.now() + serverOffsetRef.current)) / 1000)));
    setSetupRemaining(Math.max(0, Math.ceil((startsAtRef.current - (Date.now() + serverOffsetRef.current)) / 1000)));
    setResultsRemaining(resultsEndsAtRef.current ? Math.max(0, Math.ceil((resultsEndsAtRef.current - (Date.now() + serverOffsetRef.current)) / 1000)) : 0);
    pendingTargetsRef.current = session.targets || [];
    engineRef.current?.setServerTargets(pendingTargetsRef.current);
    setPhase(session.status === 'ACTIVE' ? 'PLAYING' : session.status === 'PENDING' ? 'PREPARING' : 'OVER');
    return true;
  }, []);

  const refreshCurrentSession = useCallback(async () => {
    const [currentResponse, infoResponse] = await Promise.all([
      apiClient.get('/games/seafood-hunter/sessions/current', authConfig()),
      apiClient.get('/games/seafood-hunter/participant', authConfig()),
    ]);
    const session = currentResponse.data.data?.session;
    if (!mountedRef.current) return session;
    { setGameAvailable(Boolean(infoResponse.data.data.available)); setEventStatus(infoResponse.data.data.eventStatus || null); }
    if (session) {
      applySession(session, session.serverNow);
    }
    return session;
  }, [applySession, authConfig]);

  const loadEntryState = useCallback(() => {
    if (entryLoadRef.current) return entryLoadRef.current;
    const operation = (async () => {
      const token = tokenRef.current;
      if (!token) { setError('Buka tautan Seafood Hunter dari halaman profil peserta agar akses peserta dapat diverifikasi.'); setPhase('READY'); setLoading(false); return; }
      try {
        const [infoResponse, currentResponse] = await Promise.all([
          apiClient.get('/games/seafood-hunter/participant', authConfig()),
          apiClient.get('/games/seafood-hunter/sessions/current', authConfig()),
        ]);
        if (!mountedRef.current) return;
        const info = infoResponse.data.data;
        { setGameAvailable(Boolean(info.available)); setEventStatus(info.eventStatus || null); }
        const session = currentResponse.data.data.session;
        // Only resume a round that is still running (e.g. after a refresh). A finished round
        // is not shown again on entry: opening the game always starts at the intro screen.
        if (session && ['PENDING', 'ACTIVE'].includes(session.status)) {
          applySession(session, session.serverNow);
        } else setPhase('READY');
        setNetworkState('ONLINE'); setError('');
      } catch (requestError) {
        if (!mountedRef.current) return;
        if (!navigator.onLine || !requestError.response) setNetworkState('RECONNECTING');
        setError(requestError.response?.data?.error?.message || 'Sesi permainan tidak dapat dimuat. Periksa koneksi lalu coba lagi.');
        setPhase('READY');
      } finally { if (mountedRef.current) setLoading(false); }
    })();
    entryLoadRef.current = operation;
    operation.finally(() => { if (entryLoadRef.current === operation) entryLoadRef.current = null; });
    return operation;
  }, [applySession, authConfig]);

  useEffect(() => {
    mountedRef.current = true;
    try { tokenRef.current = window.sessionStorage.getItem(tokenStorageKey) || ''; } catch { tokenRef.current = ''; }
    let active = true; let engine;
    import('./SeafoodHunterEngine.js').then(({ SeafoodHunterEngine }) => active ? SeafoodHunterEngine.create(stageRef.current, () => { if (active) setEngineReady(true); }) : null)
      .then((created) => { if (!created) return; engine = created; if (!active) { created.destroy(); return; } engineRef.current = created; if (pendingTargetsRef.current) created.setServerTargets(pendingTargetsRef.current); controllerRef.current = new AimingController((aim) => created.setAim(aim), (available) => { setSensorAvailable(available); if (available) { controllerRef.current?.setMode('ORIENTATION'); setInputMode('ORIENTATION'); } }); })
      .catch(() => { if (active) setEngineError('Renderer permainan tidak dapat dijalankan pada browser ini. Coba browser modern dengan WebGL aktif.'); });
    void loadEntryState();
    const onOffline = () => setNetworkState('RECONNECTING');
    const onOnline = () => { setNetworkState('RECONNECTING'); void loadEntryState(); };
    window.addEventListener('offline', onOffline); window.addEventListener('online', onOnline);
    return () => { mountedRef.current = false; active = false; window.clearTimeout(feedbackTimerRef.current); controllerRef.current?.destroy(); controllerRef.current = null; engineRef.current?.destroy(); engineRef.current = null; engine?.destroy(); streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null; window.removeEventListener('offline', onOffline); window.removeEventListener('online', onOnline); };
  }, [loadEntryState]);

  useEffect(() => { engineRef.current?.setRunning(['PREPARING', 'PLAYING'].includes(phase) && networkState === 'ONLINE'); }, [engineReady, phase, networkState]);

  useEffect(() => { if (phase === 'OVER') stopCamera(); }, [phase, stopCamera]);

  useEffect(() => {
    if (phase !== 'READY' || gameAvailable || !tokenRef.current) return undefined;
    const timer = window.setInterval(() => apiClient.get('/games/seafood-hunter/participant', authConfig()).then(({ data }) => { if (mountedRef.current) { setGameAvailable(Boolean(data.data.available)); setEventStatus(data.data.eventStatus || null); } }).catch(() => {}), 5000);
    return () => window.clearInterval(timer);
  }, [authConfig, gameAvailable, phase]);

  useEffect(() => {
    if (phase !== 'PREPARING') return undefined;
    const timer = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((startsAtRef.current - (Date.now() + serverOffsetRef.current)) / 1000));
      setSetupRemaining(next);
      if (next <= 0) {
        clearInterval(timer);
        void refreshCurrentSession().catch(() => { setNetworkState('RECONNECTING'); setError('Mengonfirmasi waktu mulai ke server…'); });
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase, refreshCurrentSession]);

  useEffect(() => {
    if (phase !== 'OVER' || !resultsEndsAtRef.current) return undefined;
    const timer = window.setInterval(() => setResultsRemaining(Math.max(0, Math.ceil((resultsEndsAtRef.current - (Date.now() + serverOffsetRef.current)) / 1000))), 500);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'PLAYING') return undefined;
    const timer = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((endAtRef.current - (Date.now() + serverOffsetRef.current)) / 1000));
      setRemaining(next);
      if (next === 0) {
        clearInterval(timer);
        void refreshCurrentSession().catch(() => { setNetworkState('RECONNECTING'); setError('Mengonfirmasi hasil akhir ke server…'); });
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [phase, refreshCurrentSession]);

  useEffect(() => {
    if (phase !== 'PLAYING' || !sessionIdRef.current) return undefined;
    const timer = window.setInterval(async () => {
      try {
        const { data } = await apiClient.get(`/games/seafood-hunter/sessions/${sessionIdRef.current}/status`, authConfig());
        if (!mountedRef.current) return;
        const { session, serverNow } = data.data;
        serverOffsetRef.current = Date.parse(serverNow) - Date.now();
        setScore(session.score); setCatches(session.catchCount);
        if (session.status !== 'ACTIVE') {
          resultsEndsAtRef.current = session.resultsEndsAt ? Date.parse(session.resultsEndsAt) : null;
          setResultsRemaining(resultsEndsAtRef.current ? Math.max(0, Math.ceil((resultsEndsAtRef.current - (Date.now() + serverOffsetRef.current)) / 1000)) : 0);
          setPhase('OVER');
          apiClient.get('/games/seafood-hunter/participant', authConfig()).then(({ data: info }) => { if (mountedRef.current) { setGameAvailable(Boolean(info.data.available)); setEventStatus(info.data.eventStatus || null); } }).catch(() => {});
          return;
        }
        endAtRef.current = Date.parse(session.endsAt);
        setRemaining(Math.max(0, Math.ceil((endAtRef.current - (Date.now() + serverOffsetRef.current)) / 1000)));
        setNetworkState('ONLINE'); setError('');
      } catch (requestError) { if (!navigator.onLine || !requestError.response) setNetworkState('RECONNECTING'); }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [authConfig, phase, refreshCurrentSession]);

  const requestOrientation = useCallback(async () => {
    const OrientationEvent = window.DeviceOrientationEvent; if (!OrientationEvent) return false;
    try { if (typeof OrientationEvent.requestPermission === 'function' && await OrientationEvent.requestPermission() !== 'granted') return false; controllerRef.current?.enableOrientation(); return true; }
    catch { return false; }
  }, []);

  const startGame = useCallback(async () => {
    if (!engineReady || phase === 'STARTING' || !tokenRef.current) return;
    setPhase('STARTING'); setError(''); setFeedback(null); setNetworkState('ONLINE');
    const orientationEnabled = await requestOrientation();
    if (!mountedRef.current) return;
    if (!orientationEnabled) { controllerRef.current?.disableOrientation(); controllerRef.current?.setMode('TOUCH'); setInputMode('TOUCH'); }
    await startCamera();
    if (!mountedRef.current) return;
    try {
      const { data } = await apiClient.post('/games/seafood-hunter/sessions', {}, authConfig());
      const result = data.data;
      applySession(result.session, result.session.serverNow);
      setGameAvailable(true);
    } catch (requestError) {
      if (!mountedRef.current) return;
      stopCamera();
      setPhase('READY'); if (requestError.response?.data?.error?.code === 'GAME_SESSION_NOT_RUNNING') { setGameAvailable(false); apiClient.get('/games/seafood-hunter/participant', authConfig()).then(({ data: info }) => { if (mountedRef.current) setEventStatus(info.data.eventStatus || null); }).catch(() => {}); } else setError(requestError.response?.data?.error?.message || 'Belum dapat memulai permainan. Coba lagi saat koneksi tersedia.');
      if (!navigator.onLine || !requestError.response) setNetworkState('RECONNECTING');
    }
  }, [applySession, authConfig, engineReady, phase, requestOrientation, startCamera, stopCamera]);

  const restartGame = useCallback(() => { stopCamera(); setPhase('READY'); setFeedback(null); setError(''); setScore(0); setCatches(0); sessionIdRef.current = null; endAtRef.current = null; pendingTargetsRef.current = null; controllerRef.current?.setView(0, 0); }, [stopCamera]);

  const throwNet = useCallback(async () => {
    if (phase !== 'PLAYING' || networkState !== 'ONLINE') return;
    const local = engineRef.current?.throwNet();
    if (!local?.caught) { setFeedback({ kind: 'miss', text: 'Jaring meleset', detail: 'Arahkan seafood tepat ke dalam lingkaran bidik.' }); playTone('miss'); return; }
    setFeedback({ kind: 'pending', text: 'Tangkapan dikirim', detail: 'Menunggu konfirmasi server…' });
    const eventId = crypto.randomUUID();
    try {
      const { data } = await apiClient.post(`/games/seafood-hunter/sessions/${sessionIdRef.current}/events`, { eventId, targetId: local.targetId, nonce: local.nonce, characterId: local.character.id }, authConfig());
      if (!mountedRef.current) return;
      const accepted = data.data;
      engineRef.current?.confirmCatch(local.targetId, accepted.nextTarget, accepted.points);
      setScore(accepted.score); setCatches(accepted.catchCount); setRemaining(accepted.remainingSeconds);
      if (accepted.endsAt) endAtRef.current = Date.parse(accepted.endsAt);
      if (accepted.points < 0) { setFeedback({ kind: 'miss', text: 'Zonk! Sampah plastik', detail: `${accepted.points} poin · hindari sampah` }); playTone('miss'); }
      else { setFeedback({ kind: 'catch', text: `Dapat ${accepted.character.name}!`, detail: `+${accepted.points} poin · dikonfirmasi server` }); playTone('catch'); }
    } catch (requestError) {
      if (!mountedRef.current) return;
      engineRef.current?.rejectCatch(local.targetId);
      if (!navigator.onLine || !requestError.response || requestError.response.status >= 500) {
        setNetworkState('RECONNECTING'); setError('Koneksi terputus. Tangkapan belum dianggap berhasil; menyinkronkan skor…');
        try { const current = await refreshCurrentSession(); if (current?.status === 'ACTIVE') { setNetworkState('ONLINE'); setError(''); setFeedback({ kind: 'miss', text: 'Sesi tersambung kembali', detail: 'Skor telah disinkronkan dari server.' }); } }
        catch { /* Keep the reconnect state until the browser reports online. */ }
      } else {
        setFeedback({ kind: 'miss', text: 'Tangkapan ditolak', detail: requestError.response.data?.error?.message || 'Target tidak valid.' });
        if (requestError.response.status === 409) await refreshCurrentSession().catch(() => {});
      }
    }
    window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => { if (mountedRef.current) setFeedback(null); }, 1800);
  }, [authConfig, phase, networkState, refreshCurrentSession]);

  // TOUCH mode: drag to look around the 360° scene (like a panorama photo).
  const dragRef = useRef(null);
  const startDrag = (event) => { dragRef.current = { x: event.clientX, y: event.clientY }; };
  const dragLook = (event) => {
    if (inputMode !== 'TOUCH' || phase !== 'PLAYING' || !dragRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    controllerRef.current?.dragBy((event.clientX - dragRef.current.x) / rect.width, (event.clientY - dragRef.current.y) / rect.height);
    dragRef.current = { x: event.clientX, y: event.clientY };
  };
  const endDrag = () => { dragRef.current = null; };
  const chooseInput = (mode) => { controllerRef.current?.setMode(mode); setInputMode(mode); };
  // "GERAK" tap: if the motion sensor is not running yet (permission denied/never shown, e.g.
  // inside an in-app browser), ask again from this tap - iOS only allows it from a user gesture.
  const [motionHelp, setMotionHelp] = useState('');
  const enableMotion = async () => {
    if (sensorAvailable) { chooseInput('ORIENTATION'); setMotionHelp(''); return; }
    const granted = await requestOrientation();
    if (!granted) { setMotionHelp('Sensor gerak ditolak browser. Buka di Safari/Chrome, atau izinkan "Motion & Orientation Access" di pengaturan browser, lalu muat ulang halaman.'); return; }
    // The first orientation event switches to motion mode (see the AimingController callback).
    setMotionHelp('');
    window.setTimeout(() => { if (mountedRef.current && !controllerRef.current?.sensorReported) setMotionHelp('Sensor gerak tidak mengirim data di perangkat ini. Gunakan mode sentuh: geser layar untuk melihat ke sekeliling.'); }, 1500);
  };
  const calibrate = () => { if (!controllerRef.current?.calibrate()) setFeedback({ kind: 'miss', text: 'Sensor belum siap', detail: 'Gerakkan perangkat sedikit lalu coba lagi.' }); else setFeedback({ kind: 'catch', text: 'Arah depan diatur', detail: 'Arah ponsel sekarang menjadi titik awal.' }); };
  const timerValue = phase === 'PREPARING' ? setupRemaining : phase === 'OVER' && resultsRemaining > 0 ? resultsRemaining : remaining;

  // translate="no": browser auto-translate rewrites text nodes, after which React updates
  // (score, timer, feedback) no longer reach the screen — the score appeared stuck at 0.
  return <main translate="no" className="notranslate sea-hunter relative isolate h-[100dvh] min-h-[580px] overflow-hidden bg-[#171615] text-white">
    <div className="sh-water" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
    <video ref={videoRef} className={`sh-camera absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${cameraOn ? 'opacity-100' : 'opacity-0'}`} muted playsInline autoPlay aria-label="Latar kamera permainan, diproses di perangkat ini" />
    <div className={`sh-vignette absolute inset-0 transition-opacity ${cameraOn ? 'opacity-90' : 'opacity-100'}`} aria-hidden="true" />
    <div ref={stageRef} className="sh-pixi absolute inset-0 z-[2]" aria-label="Area permainan Seafood Hunter" />
    <header className="sh-hud pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))] sm:px-7">
      <div className="sh-score rounded-2xl border border-white/15 bg-[#141311]/55 px-3 py-2 backdrop-blur-xl sm:px-4"><p className="text-[9px] font-semibold uppercase tracking-[.2em] text-white/50">Skor</p><p className="font-mono text-lg font-bold leading-6 tabular-nums"><span key={score}>{score}</span><span className="ml-1 text-[10px] font-semibold text-[#f0d68e]/70">PT</span></p></div>
      <div className="sh-timer" aria-label={phase === 'PREPARING' ? `Mulai dalam ${formatSeconds(setupRemaining)}` : phase === 'OVER' ? `Waktu hasil ${formatSeconds(resultsRemaining)}` : `Sisa waktu ${formatSeconds(remaining)}`}><span className={timerValue <= 10 ? 'text-rose-100' : ''}>{formatSeconds(timerValue)}</span></div>
    </header>
    {networkState !== 'ONLINE' && <div className="pointer-events-none absolute inset-x-0 top-[max(7.4rem,calc(env(safe-area-inset-top)+6.4rem))] z-20 flex justify-center"><span className="rounded-full border border-amber-100/25 bg-amber-200/10 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-amber-100 backdrop-blur-lg"><i className="mr-1.5 inline-block size-1.5 animate-pulse rounded-full bg-amber-200 align-middle"/>MENYAMBUNG KEMBALI</span></div>}
    {phase === 'PLAYING' && cameraError && <p role="status" className="absolute left-1/2 top-28 z-20 w-[min(90vw,430px)] -translate-x-1/2 rounded-xl border border-amber-100/20 bg-[#1d1c19]/85 px-4 py-2.5 text-center text-[11px] leading-5 text-amber-50/85 backdrop-blur-xl">{cameraError}</p>}
    {['PREPARING', 'PLAYING'].includes(phase) && <div className="sh-aim-surface absolute inset-x-0 bottom-36 top-28 z-[5] touch-none" onPointerDown={startDrag} onPointerMove={dragLook} onPointerUp={endDrag} onPointerCancel={endDrag} onPointerLeave={endDrag} aria-label={inputMode === 'TOUCH' ? 'Geser untuk melihat ke sekeliling' : 'Putar ponsel untuk mencari seafood'} />}
    <div className="pointer-events-none absolute inset-x-0 bottom-28 z-10 flex justify-center px-5">{feedback && <div key={`${feedback.kind}-${feedback.text}`} className={`sh-feedback pointer-events-none flex items-center gap-3 rounded-full border px-5 py-3 backdrop-blur-xl ${feedback.kind === 'catch' ? 'border-[#d3ae58]/35 bg-[#2a2419]/75 text-[#f2ebd9]' : 'border-orange-100/30 bg-[#42251c]/75 text-orange-50'}`} role="status" aria-live="polite"><span className="text-xl">{feedback.kind === 'catch' ? '✦' : '↗'}</span><span><strong className="block text-sm">{feedback.text}</strong><small className="text-[11px] opacity-70">{feedback.detail}</small></span></div>}</div>
    {phase === 'PLAYING' && inputMode === 'TOUCH' && <div className="sh-motion-hint pointer-events-none absolute inset-x-0 bottom-48 z-20 flex justify-center px-6"><p className="rounded-2xl border border-[#d3ae58]/40 bg-[#171615]/80 px-4 py-2.5 text-center text-xs leading-5 text-[#f2ebd9] backdrop-blur">{motionHelp || 'Ketuk “Aktifkan sensor gerak”, lalu putar badan mencari seafood. Atau geser layar untuk melihat ke sekeliling.'}</p></div>}
    {phase === 'PLAYING' && <footer className="sh-controls absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-10">
      {inputMode !== 'ORIENTATION' && <button type="button" onClick={enableMotion} className="rounded-full border border-[#d3ae58]/50 bg-[#171615]/70 px-4 py-2 text-xs font-semibold text-[#f0d68e] backdrop-blur">Aktifkan sensor gerak</button>}
      <button type="button" onClick={throwNet} disabled={!engineReady || networkState !== 'ONLINE'} aria-label="Lempar jaring" className="sh-net-button grid size-[84px] place-items-center rounded-full transition active:scale-90 disabled:opacity-50">
        <svg viewBox="0 0 48 48" width="42" height="42" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="24" cy="22" r="15" />
          <path d="M9 22h30M24 7v30M13.5 11.5l21 21M34.5 11.5l-21 21" opacity=".75" />
          <path d="M24 37v6" strokeWidth="3" />
        </svg>
      </button>
    </footer>}
    {(['LOADING', 'READY'].includes(phase)) && <div className="absolute inset-0 z-30 grid place-items-center bg-[#171615]/45 px-5 py-8 backdrop-blur-[2px]"><section className="sh-intro w-full max-w-sm rounded-[2rem] border border-white/15 bg-[#201e1b]/90 p-6 shadow-[0_24px_80px_rgba(0,0,0,.4)] backdrop-blur-2xl sm:p-8"><Link to={invitationPathFor(tokenRef.current)} onClick={stopCamera} className="sh-back mb-4"><span aria-hidden="true">←</span>Kembali ke undangan</Link><div className="mb-5 flex items-center justify-between"><span className="rounded-full border border-[#d3ae58]/20 bg-[#d3ae58]/[.07] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[.24em] text-[#f2ebd9]/80">Sesi tervalidasi</span><span className="text-2xl text-[#ffdc94]">✦</span></div><p className="text-[10px] font-semibold uppercase tracking-[.34em] text-[#f0d68e]/60">Misi pesisir</p><h2 className="mt-2 font-serif text-4xl font-medium leading-[.98] tracking-tight">Seafood ada<br/><em className="text-[#f0d68e]">di sekitarmu.</em></h2><p className="mt-4 text-sm leading-6 text-white/65">Putar badan dan arahkan kamera ke segala arah untuk mencari seafood. Mereka bergerak lincah! Ikuti radar, kejar sampai masuk lingkaran bidik, lalu lempar jaring. Hati-hati, sampah plastik mengurangi poin!</p><div className="my-5 grid grid-cols-7 gap-1 text-center text-xl" aria-label="Karakter permainan"><span>🦑</span><span>🦐</span><span>🐟</span><span>🦀</span><span>🦞</span><span>🦪</span><span>🥤</span></div>{!loading && !gameAvailable && GAME_STATUS_TEXT[eventStatus] && <div role="status" className="mb-3 rounded-xl border border-[#d3ae58]/30 bg-[#d3ae58]/[.08] p-3.5 text-left"><p className="text-sm font-semibold text-[#f0d68e]">{GAME_STATUS_TEXT[eventStatus].title}</p><p className="mt-1 text-xs leading-5 text-white/65">{GAME_STATUS_TEXT[eventStatus].detail}</p></div>}{error && <p role="alert" className="rounded-xl border border-amber-100/20 bg-amber-100/[.06] p-3 text-xs leading-5 text-amber-50/85">{error}</p>}{cameraError && <p role="status" className="mt-3 rounded-xl border border-amber-100/20 bg-amber-100/[.06] p-3 text-xs leading-5 text-amber-50/85">{cameraError}</p>}<div className="rounded-2xl border border-white/[.09] bg-black/15 p-3.5 text-[11px] leading-[1.65] text-white/55"><p><b className="text-[#f2ebd9]/85">Kontrol gerak</b> tersedia jika browser memberi izin sensor.</p><p><b className="text-[#f2ebd9]/85">Fallback sentuh</b> selalu siap digunakan.</p><p className="mt-2 text-[#f2ebd9]/65">Kamera hanya tampil di perangkat ini. Tidak ada video atau foto yang diunggah.</p></div><button onClick={startGame} disabled={loading || !engineReady || Boolean(engineError) || !tokenRef.current || networkState !== 'ONLINE' || !gameAvailable} className="sh-start mt-5 flex w-full items-center justify-between rounded-2xl px-5 py-4 text-sm font-bold text-[#211b0d] transition disabled:cursor-not-allowed"><span>{loading ? 'Memeriksa akses…' : !engineReady ? 'Menyiapkan laut…' : gameAvailable ? 'Mulai perburuan' : GAME_STATUS_TEXT[eventStatus]?.button || 'Menunggu sesi operator'}</span><span className="text-lg">↗</span></button><p className="mt-3 text-center text-[9px] uppercase tracking-[.17em] text-white/35">1 menit · skor disimpan di server</p><Link to={invitationPathFor(tokenRef.current)} className="mt-4 block text-center text-xs text-[#9e9279]">Kembali ke undangan</Link></section></div>}
    {phase === 'STARTING' && <div className="absolute inset-0 z-30 grid place-items-center bg-[#171615]/55 px-6 text-center backdrop-blur-sm"><div><div className="sh-spinner mx-auto mb-4 size-11 rounded-full border-2 border-[#d3ae58]/20 border-t-[#f0d68e]"/><p className="font-medium">Membuka perairan…</p><p className="mt-2 text-xs text-white/50">Meminta izin sensor dan menghubungkan sesi ke server</p></div></div>}
    {phase === 'PREPARING' && <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center px-5"><section className="sh-intro w-full max-w-sm rounded-[2rem] border border-white/15 bg-[#201e1b]/78 p-6 text-center shadow-[0_24px_80px_rgba(0,0,0,.35)] backdrop-blur-xl"><p className="text-[10px] font-bold uppercase tracking-[.3em] text-[#f0d68e]/60">Sesi dimulai dari server</p><h2 className="mt-3 font-serif text-3xl font-medium">{setupRemaining > countdownSeconds ? 'Bersiap' : 'Bersiap!'}</h2><p className="mt-3 font-mono text-5xl font-semibold tabular-nums text-[#f0d68e]">{formatSeconds(setupRemaining > countdownSeconds ? setupRemaining - countdownSeconds : setupRemaining)}</p><p className="mt-3 text-xs leading-5 text-white/55">{inputMode === 'ORIENTATION' ? 'Hadapkan ponsel ke depan. Setelah mulai, putar badan untuk mencari seafood di sekelilingmu.' : 'Sensor gerak tidak aktif: geser layar untuk melihat ke sekeliling.'} Permainan dimulai otomatis saat waktu server tiba.</p></section></div>}
    {phase === 'OVER' && <div className="absolute inset-0 z-30 grid place-items-center bg-[#171615]/65 px-5 backdrop-blur-md"><section className="sh-intro w-full max-w-sm rounded-[2rem] border border-white/15 bg-[#201e1b]/90 p-7 text-center"><p className="text-[10px] font-bold uppercase tracking-[.32em] text-[#f0d68e]/65">Perburuan selesai</p><h2 className="mt-3 font-serif text-5xl font-medium">{score}<span className="ml-2 text-base font-sans font-bold text-[#f0d68e]/75">PTS</span></h2><p className="mt-2 text-sm text-white/60">{catches} tangkapan · hasil tersimpan di server</p>{resultsRemaining > 0 && <p className="mt-3 text-xs text-[#f0d68e]/70">Waktu hasil: {formatSeconds(resultsRemaining)}</p>}<div className="mt-7 grid gap-3"><button onClick={restartGame} disabled={!gameAvailable} className="sh-start rounded-2xl px-5 py-4 text-sm font-bold text-[#211b0d] disabled:opacity-50">Main lagi <span className="ml-2">↻</span></button>{!gameAvailable && GAME_STATUS_TEXT[eventStatus] && <p className="-mt-1 text-xs leading-5 text-[#f0d68e]/80">{GAME_STATUS_TEXT[eventStatus].title}. {eventStatus === 'ENDED' ? 'Tidak bisa main lagi.' : ''}</p>}<Link to={invitationPathFor(tokenRef.current)} onClick={stopCamera} className="rounded-2xl border border-white/12 px-5 py-3.5 text-xs font-semibold text-white/70">Kembali ke undangan · pilih game</Link></div></section></div>}
  </main>;
}
