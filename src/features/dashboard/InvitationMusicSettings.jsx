import { useEffect, useRef, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { useToastMessage } from '../../app/Toast.jsx';
import { useConfirm } from '../../app/Dialog.jsx';

const MAX_BYTES = 15 * 1024 * 1024;
const formatSize = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

// Dashboard card: choose the background song played on every digital invitation.
export default function InvitationMusicSettings() {
  const confirm = useConfirm();
  const inputRef = useRef(null);
  const [music, setMusic] = useState(null);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useToastMessage('error');
  const [notice, setNotice] = useToastMessage('success');

  useEffect(() => {
    apiClient.get('/admin/event-media/music')
      .then(({ data }) => setMusic(data.data.music))
      .catch((cause) => setError(cause.response?.data?.error?.message || 'Musik undangan belum dapat dimuat.'))
      .finally(() => setLoading(false));
  }, []);

  function choose(event) {
    const picked = event.target.files?.[0] || null;
    setError('');
    if (picked && picked.size > MAX_BYTES) { setError('Ukuran lagu maksimal 15 MB.'); event.target.value = ''; setFile(null); return; }
    setFile(picked);
  }

  async function upload(event) {
    event.preventDefault();
    if (!file) return;
    if (music && !await confirm({ title: 'Ganti musik undangan?', message: `“${music.title}” akan diganti dengan lagu baru di semua undangan.`, confirmLabel: 'Ganti lagu' })) return;
    setBusy(true); setProgress(0); setError(''); setNotice('');
    try {
      const form = new FormData();
      form.append('music', file);
      const { data } = await apiClient.put('/admin/event-media/music', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (step) => { if (step.total) setProgress(Math.round((step.loaded / step.total) * 100)); },
      });
      setMusic(data.data.music);
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
      setNotice('Musik undangan tersimpan. Tamu akan mendengarnya saat membuka undangan.');
    } catch (cause) {
      setError(cause.response?.data?.error?.message || 'Musik tidak dapat diunggah.');
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!await confirm({ title: 'Hapus musik undangan?', message: 'Undangan akan tampil tanpa musik sampai Anda mengunggah lagu baru.', confirmLabel: 'Hapus musik', tone: 'danger' })) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await apiClient.delete('/admin/event-media/music');
      setMusic(null);
      setNotice('Musik undangan dihapus.');
    } catch (cause) {
      setError(cause.response?.data?.error?.message || 'Musik belum dapat dihapus.');
    } finally { setBusy(false); }
  }

  return <section className="mt-5 rounded-2xl border border-[#d3ae58]/30 bg-[#201e1b]/90 p-5 sm:p-6">
    <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#d3ae58]">Musik undangan</p>
    <p className="mt-1 max-w-2xl text-sm leading-6 text-[#b7ad98]">Lagu latar yang diputar saat tamu membuka undangan digital. Tamu bisa mematikannya lewat tombol ♪. MP3 atau M4A, maksimal 15 MB. Pastikan lagu boleh dipakai untuk undangan publik.</p>
    {error && <p role="alert" className="mt-4 rounded-lg bg-rose-400/10 px-3 py-2 text-sm text-rose-100">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded-lg bg-emerald-300/10 px-3 py-2 text-sm text-emerald-100">{notice}</p>}

    <div className="mt-4 rounded-xl border border-[#d3ae58]/15 bg-[#171615]/70 p-4">
      {loading ? <p className="text-sm text-[#a99c7e]">Memuat musik…</p> : music ? <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#d3ae58]/15 text-xl text-[#f0d68e]" aria-hidden="true">♫</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-[#f2ebd9]">{music.title}</p>
          <p className="text-[11px] text-[#8d836f]">{formatSize(music.sizeBytes)} · diunggah {new Date(music.updatedAt).toLocaleString('id-ID')}</p>
          <audio controls preload="none" src={music.url} className="mt-2 h-9 w-full max-w-md [color-scheme:dark]" />
        </div>
        <button type="button" disabled={busy} onClick={remove} className="self-start rounded-lg px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-400/10 disabled:opacity-50 sm:self-center">Hapus</button>
      </div> : <p className="text-sm text-[#8d836f]">Belum ada musik. Undangan saat ini tampil tanpa musik.</p>}
    </div>

    <form onSubmit={upload} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="flex-1 text-xs font-medium text-[#c2b9a5]">{music ? 'Ganti dengan lagu lain' : 'Pilih lagu'}<input ref={inputRef} type="file" accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,.mp3,.m4a" onChange={choose} className="mt-2 block w-full rounded-xl border border-[#d3ae58]/20 bg-[#171615] p-2.5 text-sm text-[#e7ddc5] file:mr-3 file:rounded-lg file:border-0 file:bg-[#d3ae58]/15 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#f0d68e]" /></label>
      <button disabled={busy || !file} className="rounded-xl bg-[#d3ae58] px-5 py-3 text-sm font-semibold text-[#211b0d] disabled:opacity-50">{busy ? (progress ? `Mengunggah ${progress}%` : 'Menyimpan…') : 'Unggah lagu'}</button>
    </form>
  </section>;
}
