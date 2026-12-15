import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { useToast, useToastMessage } from '../../app/Toast.jsx';
import { characterEmoji } from '../public/characterArt.jsx';

function tokenFromQr(rawValue) {
  const value = String(rawValue || '').trim();
  if (/^[A-Za-z0-9_-]{40,100}$/.test(value)) return value;
  try {
    const parsed = new URL(value);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const ticketIndex = segments.lastIndexOf('ticket');
    const token = ticketIndex >= 0 ? segments[ticketIndex + 1] : '';
    return /^[A-Za-z0-9_-]{40,100}$/.test(token || '') ? token : null;
  } catch { return null; }
}

function playFeedback(success) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = success ? 880 : 260;
    gain.gain.value = 0.08;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + (success ? 0.12 : 0.24));
    oscillator.onended = () => { void context.close(); };
  } catch { /* Sound is optional when the browser blocks audio. */ }
}

const toneStyles = {
  success: 'border-emerald-300/25 bg-emerald-300/[.07] text-emerald-100',
  duplicate: 'border-[#d3ae58]/25 bg-[#d3ae58]/[.07] text-[#f2ebd9]',
  failed: 'border-rose-300/25 bg-rose-300/[.06] text-rose-100',
  ready: 'border-[#d3ae58]/20 bg-[#d3ae58]/[.05] text-[#f2ebd9]',
};

function outcomeTone(outcome) {
  if (outcome === 'SUCCESS') return 'success';
  if (outcome === 'ALREADY_CHECKED_IN') return 'duplicate';
  return 'failed';
}

function outcomeHeading(outcome) {
  return ({
    SUCCESS: 'Check-in berhasil',
    ALREADY_CHECKED_IN: 'Undangan sudah digunakan',
    INVALID_TICKET: 'Undangan tidak valid',
    PARTICIPANT_CANCELLED: 'Undangan dibatalkan',
    CANCELLED: 'Undangan dibatalkan',
    RSVP_NOT_ATTENDING: 'RSVP tidak hadir',
  })[outcome] || 'Hasil check-in';
}

// `api`/`basePath` let the same screen run on the public desk link (/desk/:token), which
// authenticates with a desk token header instead of a staff session.
export default function CheckinPage({ api = apiClient, basePath = '/checkins', desk = null }) {
  const toast = useToast();
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const streamRef = useRef(null);
  // The camera stays on between guests; this lock only pauses reading QR codes while a
  // result is open. (Restarting the camera for every guest made iPhones hang after a while.)
  const scanLockRef = useRef(false);
  const lastScanRef = useRef({ text: '', at: 0 });
  const idempotencyRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [pending, setPending] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [manualResults, setManualResults] = useState([]);
  const [manualError, setManualError] = useState('');
  const [networkError, setNetworkError] = useToastMessage('error');
  const [checkinStats, setCheckinStats] = useState(null);

  const loadCheckinStats = useCallback(async () => {
    try {
      const { data } = await api.get(`${basePath}/stats`);
      setCheckinStats(data.data.stats);
    } catch { /* Scanner and manual search remain available when the summary is offline. */ }
  }, []);

  const stopCamera = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  }, []);

  // Read QR codes again. The QR that was just handled is ignored for a few seconds, so a
  // ticket still in front of the camera does not open the same result twice.
  const resumeScanning = useCallback(() => {
    lastScanRef.current = { ...lastScanRef.current, at: Date.now() };
    scanLockRef.current = false;
  }, []);

  // iOS may freeze or end the camera when the phone locks or the tab goes to the
  // background: restart the preview when the page is visible again.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !streamRef.current) return;
      const live = streamRef.current.getVideoTracks().some((track) => track.readyState === 'live');
      if (!live) stopCamera();
      else if (videoRef.current?.paused) void videoRef.current.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  useEffect(() => {
    void loadCheckinStats();
    const timer = window.setInterval(loadCheckinStats, 30_000);
    return () => window.clearInterval(timer);
  }, [loadCheckinStats]);

  const showScanOutcome = useCallback((scan) => {
    if (scan.outcome === 'READY') {
      setPending({ type: 'QR_SCAN', participant: scan.participant, token: scan.token });
      playFeedback(true);
      return;
    }
    setResult(scan);
    setPending(null);
    idempotencyRef.current = null;
    playFeedback(false);
  }, []);

  const lookupScannedTicket = useCallback(async (rawValue) => {
    const token = tokenFromQr(rawValue);
    if (!token) {
      showScanOutcome({ outcome: 'INVALID_TICKET', message: 'QR bukan undangan BDG yang valid.', participant: null });
      return;
    }
    setBusy(true);
    setNetworkError('');
    try {
      const { data } = await api.post(`${basePath}/scan`, { token });
      showScanOutcome({ ...data.data, token });
    } catch (error) {
      setNetworkError(error.response?.data?.error?.message || 'Server tidak dapat memvalidasi undangan. Periksa koneksi lalu coba kembali.');
      playFeedback(false);
      resumeScanning();
    } finally { setBusy(false); }
  }, [showScanOutcome, resumeScanning]);

  const startCamera = useCallback(async () => {
    setCameraError('');
    setNetworkError('');
    if (!window.isSecureContext) {
      setCameraError('Kamera memerlukan halaman HTTPS. Gunakan alamat localhost saat development.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser ini tidak menyediakan akses kamera. Gunakan pencarian manual.');
      return;
    }
    if (pending || busy) return;
    if (streamRef.current) { resumeScanning(); return; }
    scanLockRef.current = false;
    try {
      const { BrowserQRCodeReader } = await import('@zxing/browser');
      // 720p is plenty for a QR code and keeps the frame copies small on phones.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      streamRef.current = stream;
      stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => { if (streamRef.current === stream) stopCamera(); }));
      const reader = new BrowserQRCodeReader(undefined, { delayBetweenScanAttempts: 250, delayBetweenScanSuccess: 500 });
      const controls = await reader.decodeFromStream(stream, videoRef.current, (decoded) => {
        if (!decoded || scanLockRef.current) return;
        const text = decoded.getText();
        const last = lastScanRef.current;
        if (text === last.text && Date.now() - last.at < 3000) return;
        scanLockRef.current = true;
        lastScanRef.current = { text, at: Date.now() };
        void lookupScannedTicket(text);
      });
      if (streamRef.current !== stream) { controls.stop(); return; } // stopped while starting
      controlsRef.current = controls;
      setCameraActive(true);
    } catch (error) {
      stopCamera();
      if (error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError') {
        setCameraError('Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser atau gunakan pencarian manual.');
      } else if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
        setCameraError('Kamera tidak ditemukan pada perangkat ini. Gunakan pencarian manual.');
      } else if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError') {
        setCameraError('Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut atau gunakan pencarian manual.');
      } else {
        setCameraError('Kamera tidak dapat dinyalakan. Periksa izin browser atau gunakan pencarian manual.');
      }
    }
  }, [pending, busy, lookupScannedTicket, stopCamera, resumeScanning]);

  async function searchManually(event) {
    event.preventDefault();
    setManualError(''); setManualResults([]);
    if (manualQuery.trim().length < 2) { setManualError('Masukkan minimal dua karakter nama atau kode undangan.'); return; }
    try {
      const { data } = await api.get(`${basePath}/search`, { params: { q: manualQuery.trim() } });
      setManualResults(data.data.participants);
      if (!data.data.participants.length) setManualError('Undangan yang sesuai tidak ditemukan.');
    } catch (error) {
      setManualError(error.response?.data?.error?.message || 'Pencarian tidak dapat dilakukan. Periksa koneksi.');
    }
  }

  function selectManualParticipant(participant) {
    stopCamera();
    setResult(null); setNetworkError(''); setManualError('');
    idempotencyRef.current = null;
    if (participant.checkInStatus === 'CHECKED_IN') {
      setResult({ outcome: 'ALREADY_CHECKED_IN', participant, checkedInAt: participant.checkedInAt, message: 'Undangan ini sudah pernah check-in.' });
      playFeedback(false);
      return;
    }
    setPending({ type: 'MANUAL_SEARCH', participant });
  }

  async function confirmCheckin() {
    if (!pending || busy) return;
    setBusy(true); setNetworkError('');
    const idempotencyKey = idempotencyRef.current || crypto.randomUUID();
    idempotencyRef.current = idempotencyKey;
    try {
      const endpoint = pending.type === 'QR_SCAN' ? `${basePath}/confirm` : `${basePath}/manual`;
      const body = pending.type === 'QR_SCAN'
        ? { token: pending.token, idempotencyKey }
        : { participantId: pending.participant.id, idempotencyKey };
      const { data } = await api.post(endpoint, body);
      setPending(null); setResult(data.data); idempotencyRef.current = null;
      playFeedback(data.data.outcome === 'SUCCESS');
      const name = data.data.participant?.fullName || pending.participant?.fullName || 'Undangan';
      if (data.data.outcome === 'SUCCESS') { void loadCheckinStats(); toast.success(`${name} berhasil check-in.`); }
      else if (data.data.outcome === 'ALREADY_CHECKED_IN') toast.info(`${name} sudah check-in sebelumnya.`);
      else toast.error('Undangan tidak valid atau sudah dibatalkan.');
    } catch (error) {
      setNetworkError(error.response?.data?.error?.message || 'Server belum mengonfirmasi check-in. Data belum dianggap berhasil; Anda dapat mencoba lagi.');
      playFeedback(false);
    } finally { setBusy(false); }
  }

  function resetForNext() {
    setResult(null); setPending(null); setNetworkError(''); setCameraError(''); setManualResults([]); setManualQuery('');
    idempotencyRef.current = null;
    void startCamera();
  }

  // Close a finished result; the camera (if on) goes back to reading QR codes.
  function closeResult() { setResult(null); setNetworkError(''); idempotencyRef.current = null; resumeScanning(); }

  const current = pending ? { ...pending, outcome: 'READY' } : result;
  // While the result window is open: lock page scroll; Escape closes a finished result.
  useEffect(() => {
    if (!current) return undefined;
    const onKey = (event) => { if (event.key === 'Escape' && result) closeResult(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [Boolean(current), result]);
  const alreadyChecked = pending?.participant?.checkInStatus === 'CHECKED_IN';

  return <main className="min-h-screen bdg-luxe-page text-[#f5f0e5]">
    <header className="border-b border-[#d3ae58]/20 bg-[#171615]/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-7">
        <div className="flex items-center gap-3"><img src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" className="h-10 w-auto shrink-0 drop-shadow-[0_3px_8px_rgba(0,0,0,.45)]" /><div><p className="text-sm font-semibold">{desk ? desk.label : 'Check-in undangan'}</p><p className="text-xs text-[#9e9279]">{desk ? `Meja check-in · berlaku s/d ${new Date(desk.expiresAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}` : 'BDG Anniversary Experience'}</p></div></div>
        {desk && <span className="shrink-0 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-2.5 py-1 text-[10px] font-semibold text-emerald-100">Tanpa login</span>}
      </div>
    </header>

    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-7 sm:py-9 lg:grid-cols-[1.1fr_.9fr]">
      <section className="min-w-0">
        <div className="mb-5"><p className="text-[11px] font-semibold uppercase tracking-[.22em] text-[#d3ae58]">Meja penerimaan</p><h1 className="mt-2 text-2xl font-semibold sm:text-3xl">Pindai undangan</h1><p className="mt-2 max-w-xl text-sm leading-6 text-[#b7ad98]">Arahkan kamera ke QR undangan tamu. Nama dan karakter undangan akan tampil untuk dikonfirmasi sebelum status kehadiran disimpan.</p></div>

        {checkinStats && <section aria-label="Ringkasan kehadiran" className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{[
          ['Undangan', checkinStats.invitedCount], ['RSVP hadir', checkinStats.attendingCount], ['Sudah check-in', checkinStats.checkedInCount], ['Belum hadir', checkinStats.notCheckedInCount],
        ].map(([label, value]) => <article key={label} className="rounded-2xl border border-[#d3ae58]/20 bg-[#201e1b]/90 p-3.5 sm:p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-[#9e9279]">{label}</p><p className="mt-2 text-xl font-semibold tabular-nums text-[#f2ebd9]">{Number(value).toLocaleString('id-ID')}</p></article>)}</section>}

        <div className="overflow-hidden rounded-3xl border border-[#d3ae58]/20 bg-[#201e1b]/90 shadow-xl shadow-black/10">
          <div className="relative aspect-[4/3] max-h-[440px] bg-[#141311] sm:aspect-video">
            <video ref={videoRef} muted playsInline autoPlay className={`h-full w-full object-cover ${cameraActive ? '' : 'hidden'}`} aria-label="Tampilan kamera pemindai QR" />
            {!cameraActive && <div className="absolute inset-0 grid place-items-center px-6 text-center"><div><div className="mx-auto grid size-16 place-items-center rounded-2xl border border-[#d3ae58]/15 bg-[#d3ae58]/[.06] text-3xl text-[#f0d68e]">⌗</div><p className="mt-4 font-medium">Kamera siap digunakan</p><p className="mt-1 text-sm text-[#9e9279]">Kamera belakang dipilih otomatis jika tersedia.</p></div></div>}
            {cameraActive && <div className="pointer-events-none absolute inset-0 grid place-items-center"><div className="relative aspect-square w-[min(64vw,260px)] rounded-3xl border-2 border-[#d3ae58]/90 shadow-[0_0_0_999px_rgba(10,9,8,.45),0_0_36px_rgba(211,174,88,.25)]"><span className="absolute -left-1 -top-1 size-6 rounded-tl-xl border-l-4 border-t-4 border-[#d3ae58]"/><span className="absolute -right-1 -top-1 size-6 rounded-tr-xl border-r-4 border-t-4 border-[#d3ae58]"/><span className="absolute -bottom-1 -left-1 size-6 rounded-bl-xl border-b-4 border-l-4 border-[#d3ae58]"/><span className="absolute -bottom-1 -right-1 size-6 rounded-br-xl border-b-4 border-r-4 border-[#d3ae58]"/><span className="absolute left-0 right-0 top-1/2 h-px animate-pulse bg-[#f0d68e]/80"/></div></div>}
            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-[#d3ae58]/20 bg-black/50 px-3 py-1.5 text-[11px] text-white/80 backdrop-blur"><span className={`size-1.5 rounded-full ${cameraActive ? 'animate-pulse bg-emerald-300' : 'bg-[#8d836f]'}`}/>{cameraActive ? 'Kamera aktif' : 'Kamera mati'}</div>
          </div>
          <div className="p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-3"><button onClick={() => cameraActive ? stopCamera() : void startCamera()} disabled={Boolean(pending) || busy} className="rounded-xl bg-[#d3ae58] px-4 py-3 text-sm font-semibold text-[#211b0d] transition hover:bg-[#f0d68e] disabled:opacity-50">{cameraActive ? 'Matikan kamera' : 'Nyalakan kamera'}</button><button onClick={() => { setManualError(''); document.getElementById('manual-checkin-search')?.focus(); }} className="rounded-xl border border-[#d3ae58]/20 px-4 py-3 text-sm text-[#e7ddc5] transition hover:border-[#d3ae58]/35">Pencarian manual</button></div>
            <p className="mt-3 text-center text-[11px] leading-5 text-[#9e9279]">Kamera hanya digunakan untuk membaca QR di perangkat ini. Frame video tidak direkam atau diunggah.</p>
            {cameraError && <p role="alert" className="mt-3 rounded-xl border border-[#d3ae58]/20 bg-[#d3ae58]/[.05] p-3 text-xs leading-5 text-[#f2ebd9]">{cameraError}</p>}
          </div>
        </div>

        <section className="mt-5 rounded-2xl border border-[#d3ae58]/20 bg-[#d3ae58]/[.04] p-4 sm:p-5">
          <div className="mb-3"><h2 className="text-sm font-semibold">Cari undangan manual</h2><p className="mt-1 text-xs text-[#9e9279]">Gunakan nama atau kode undangan saat QR rusak atau kamera tidak tersedia.</p></div>
          <form onSubmit={searchManually} className="flex gap-2"><input id="manual-checkin-search" value={manualQuery} onChange={(event) => setManualQuery(event.target.value)} placeholder="Nama atau kode undangan" maxLength={80} className="min-w-0 flex-1 rounded-xl border border-[#d3ae58]/20 bdg-luxe-page px-3.5 py-3 text-sm text-[#f5f0e5] outline-none placeholder:text-[#8d836f] focus:border-[#d3ae58]/40"/><button disabled={busy} className="rounded-xl border border-[#d3ae58]/20 bg-[#d3ae58]/[.07] px-4 text-sm font-medium text-[#f2ebd9] disabled:opacity-50">Cari</button></form>
          {manualError && <p role="status" className="mt-3 text-xs text-[#f2ebd9]">{manualError}</p>}
          {!!manualResults.length && <div className="mt-3 divide-y divide-[#d3ae58]/15 overflow-hidden rounded-xl border border-[#d3ae58]/15">{manualResults.map((participant) => <button key={participant.id} onClick={() => selectManualParticipant(participant)} className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-[#d3ae58]/[.06]"><span className="min-w-0"><strong className="block truncate text-sm font-medium">{participant.fullName}</strong><small className="text-xs text-[#9e9279]">{participant.participantCode} · {participant.character?.name || 'Karakter belum tersedia'}</small></span><span className={`shrink-0 text-[10px] font-semibold uppercase tracking-wide ${participant.checkInStatus === 'CHECKED_IN' ? 'text-[#f0d68e]' : 'text-[#f0d68e]'}`}>{participant.checkInStatus === 'CHECKED_IN' ? 'Sudah hadir' : 'Belum check-in'}</span></button>)}</div>}
          {networkError && <p role="alert" className="mt-3 rounded-xl border border-rose-300/20 bg-rose-300/[.04] p-3 text-xs leading-5 text-rose-100">{networkError}</p>}
        </section>
      </section>

      <aside className="min-w-0">
        <div className="mb-4 flex items-center justify-between"><div><p className="text-[11px] font-semibold uppercase tracking-[.22em] text-[#9e9279]">Validasi backend</p><h2 className="mt-1 text-lg font-semibold">Hasil pemindaian</h2></div><span className="rounded-full border border-[#d3ae58]/20 px-2.5 py-1 text-[10px] text-[#9e9279]">Live</span></div>
        <div className="grid min-h-56 place-items-center rounded-3xl border border-dashed border-[#d3ae58]/20 bg-[#d3ae58]/[.03] p-6 text-center"><div><span className="text-3xl text-[#8d836f]">⌗</span><p className="mt-3 text-sm text-[#b7ad98]">Belum ada undangan yang dipindai</p><p className="mt-1 text-xs text-[#8d836f]">Setelah QR terbaca, hasilnya muncul sebagai jendela di atas kamera.</p></div></div>
        <div className="mt-4 rounded-2xl border border-[#d3ae58]/15 bg-[#d3ae58]/[.03] p-4"><p className="text-xs font-medium text-[#c2b9a5]">Alur aman</p><ol className="mt-2 space-y-2 text-xs leading-5 text-[#9e9279]"><li><span className="mr-2 text-[#d3ae58]">01</span>QR dicek ke database menggunakan hash token.</li><li><span className="mr-2 text-[#d3ae58]">02</span>Operator memeriksa nama dan mengonfirmasi.</li><li><span className="mr-2 text-[#d3ae58]">03</span>Server mencatat satu kali dan memberi tanda berhasil.</li></ol></div>
      </aside>
    </div>
    {current && <div className="checkin-result-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6" onClick={(event) => { if (event.target === event.currentTarget && result) closeResult(); }}>
      <div className="w-full max-w-lg overflow-hidden rounded-t-3xl bg-[#1d1b18] sm:rounded-3xl"><article role="dialog" aria-modal="true" aria-labelledby="checkin-result-title" className={`checkin-result-sheet overflow-hidden rounded-t-3xl border bg-[#1d1b18] p-5 sm:rounded-3xl sm:p-6 ${toneStyles[current.outcome === 'READY' ? 'ready' : outcomeTone(current.outcome)] || toneStyles.failed}`}>
          <div className="flex items-start gap-3">{result && <button type="button" onClick={closeResult} aria-label="Tutup" className="order-last ml-auto grid size-9 shrink-0 place-items-center rounded-full border border-[#d3ae58]/25 text-white/70">✕</button>}<span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#d3ae58]/[.09] text-lg">{current.outcome === 'READY' ? '◉' : current.outcome === 'SUCCESS' ? '✓' : current.outcome === 'ALREADY_CHECKED_IN' ? '↻' : '!'}</span><div><p className="text-[10px] font-bold uppercase tracking-[.2em] opacity-70">{current.outcome === 'READY' ? 'Undangan valid · menunggu konfirmasi' : current.outcome === 'SUCCESS' ? 'Tersimpan di server' : 'Pemeriksaan undangan'}</p><h3 id="checkin-result-title" className="mt-1 text-xl font-semibold">{current.outcome === 'READY' ? 'Konfirmasi undangan' : outcomeHeading(current.outcome)}</h3></div></div>
          {current.participant && <div className="mt-5 flex items-center gap-4 rounded-2xl border border-[#d3ae58]/20 bg-black/[.12] p-3.5">{current.participant.photoUrl ? <img src={current.participant.photoUrl} alt={`Foto ${current.participant.fullName}`} className="size-16 rounded-xl object-cover"/> : <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-[#d3ae58]/[.07] text-2xl text-[#f2ebd9]">{current.participant.character?.name ? characterEmoji(current.participant.character) : '♙'}</div>}<div className="min-w-0"><p className="truncate text-base font-semibold">{current.participant.fullName}</p><p className="mt-1 text-xs text-[#b7ad98]">{current.participant.participantCode}</p><p className="mt-1 text-xs text-[#f0d68e]">{current.participant.character?.name || 'Karakter tidak tersedia'}</p></div></div>}
          {current.message && <p className="mt-4 text-sm leading-6 opacity-90">{current.message}</p>}
          {current.outcome === 'READY' && alreadyChecked && <p className="mt-4 text-sm text-[#f2ebd9]">Undangan ini sudah pernah check-in.</p>}
          {current.checkedInAt && <div className="mt-4 rounded-xl border border-[#d3ae58]/20 bg-black/[.1] p-3"><p className="text-[10px] uppercase tracking-wider opacity-60">Waktu check-in</p><p className="mt-1 text-sm font-medium">{new Date(current.checkedInAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</p></div>}
          {pending && !alreadyChecked && <div className="mt-5 grid grid-cols-2 gap-2"><button onClick={() => { setPending(null); setManualError(''); idempotencyRef.current = null; resumeScanning(); }} disabled={busy} className="rounded-xl border border-[#d3ae58]/30 px-3 py-3 text-sm text-white/75 disabled:opacity-50">Batal</button><button onClick={() => void confirmCheckin()} disabled={busy} className="rounded-xl bg-[#f0d68e] px-3 py-3 text-sm font-bold text-[#211b0d] disabled:opacity-50">{busy ? 'Menyimpan…' : 'Konfirmasi check-in'}</button></div>}
          {networkError && pending && <button onClick={() => void confirmCheckin()} disabled={busy} className="mt-3 w-full rounded-xl border border-[#d3ae58]/25 px-3 py-3 text-sm font-medium text-[#f2ebd9] disabled:opacity-50">{busy ? 'Menghubungi server…' : 'Coba konfirmasi lagi'}</button>}
          {result && <button onClick={resetForNext} className="mt-5 w-full rounded-xl bg-[#d3ae58] px-4 py-3.5 text-sm font-bold text-[#211b0d] transition hover:bg-[#f0d68e]">Scan undangan berikutnya</button>}
        </article></div>
    </div>}
  </main>;
}

