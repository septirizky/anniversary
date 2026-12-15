import { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { useToastMessage } from '../../app/Toast.jsx';
import { useConfirm } from '../../app/Dialog.jsx';

export default function InvitationPhotoSettings() {
  const confirm = useConfirm();
  const [photos, setPhotos] = useState([]);
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useToastMessage('error');
  const [notice, setNotice] = useToastMessage('success');

  async function load() {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/admin/event-media/invitation-photos');
      setPhotos(data.data.photos);
      setError('');
    } catch (cause) {
      setError(cause.response?.data?.error?.message || 'Foto undangan belum dapat dimuat.');
    } finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, []);

  async function upload(event) {
    event.preventDefault();
    if (!files.length) return;
    const formElement = event.currentTarget;
    setBusy(true); setError(''); setNotice('');
    try {
      const form = new FormData();
      files.forEach((file) => form.append('photos', file));
      await apiClient.post('/admin/event-media/invitation-photos', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setFiles([]);
      formElement.reset();
      setNotice(`${files.length} foto kenangan berhasil ditambahkan ke undangan.`);
      await load();
    } catch (cause) {
      setError(cause.response?.data?.error?.message || 'Foto tidak dapat diunggah.');
    } finally { setBusy(false); }
  }

  async function remove(photo) {
    if (!await confirm({ title: 'Hapus foto ini?', message: 'Foto akan dihapus dari lembar kenangan di semua undangan.', confirmLabel: 'Hapus foto', tone: 'danger' })) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await apiClient.delete(`/admin/event-media/invitation-photos/${photo.id}`);
      setNotice('Foto dihapus dari undangan.');
      await load();
    } catch (cause) {
      setError(cause.response?.data?.error?.message || 'Foto belum dapat dihapus.');
    } finally { setBusy(false); }
  }

  return <section className="mb-8 rounded-2xl border border-[#d3ae58]/30 bg-[#201e1b]/90 p-5 sm:p-6">
    <div className="mb-5"><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#d3ae58]">Konfigurasi undangan</p><h2 className="mt-1 font-serif text-xl font-semibold text-[#f2ebd9]">Foto kenangan</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-[#b7ad98]">Unggah foto sejarah Bandar Djakarta yang akan tampil pada lembar kenangan di setiap undangan. JPG, PNG, atau WebP, maksimal 5 MB per foto.</p></div>
    {error && <p role="alert" className="mb-3 rounded-lg bg-rose-400/10 px-3 py-2 text-sm text-rose-100">{error}</p>}
    {notice && <p role="status" className="mb-3 rounded-lg bg-emerald-300/10 px-3 py-2 text-sm text-emerald-100">{notice}</p>}
    <form onSubmit={upload} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="flex-1 text-xs font-medium text-[#c2b9a5]">Pilih foto (bisa beberapa)<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => setFiles(Array.from(event.target.files || []))} className="mt-2 block w-full rounded-xl border border-[#d3ae58]/20 bg-[#171615] p-2.5 text-sm text-[#e7ddc5] file:mr-3 file:rounded-lg file:border-0 file:bg-[#d3ae58]/15 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#f0d68e]" /></label>
      <button disabled={busy || !files.length} className="rounded-xl bg-[#d3ae58] px-5 py-3 text-sm font-semibold text-[#211b0d] disabled:opacity-50">{busy ? 'Menyimpan…' : `Unggah${files.length ? ` ${files.length} foto` : ''}`}</button>
    </form>
    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {photos.map((photo) => <article key={photo.id} className="overflow-hidden rounded-xl border border-[#d3ae58]/20 bg-[#171615]">
        <img src={photo.url} alt="Foto kenangan acara" className="aspect-[4/3] w-full object-cover" />
        <div className="flex items-center justify-between gap-2 p-2.5"><span className="truncate text-[10px] text-[#a99c7e]">{new Date(photo.createdAt).toLocaleDateString('id-ID')}</span><button disabled={busy} onClick={() => remove(photo)} className="text-xs text-rose-200 hover:text-rose-100 disabled:opacity-50">Hapus</button></div>
      </article>)}
      {!loading && photos.length === 0 && <p className="col-span-full rounded-xl border border-dashed border-[#d3ae58]/20 p-6 text-center text-sm text-[#8d836f]">Belum ada foto. Foto unggahan akan tampil di undangan publik.</p>}
      {loading && <p className="col-span-full py-4 text-sm text-[#a99c7e]">Memuat konfigurasi foto…</p>}
    </div>
  </section>;
}
