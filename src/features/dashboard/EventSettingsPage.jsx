import { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { formatEventDay, ICS_URL } from '../public/eventFormat.js';
import { DEFAULT_DRESSCODE, DresscodeSwatch } from '../public/InvitationPages.jsx';
import { useToastMessage } from '../../app/Toast.jsx';
import InvitationMusicSettings from './InvitationMusicSettings.jsx';

const EMPTY = { eventDate: '', startTime: '', endTime: '', venueName: '', venueAddress: '', mapsUrl: '', dresscodeNote: '', dresscodeTheme: '' };
const MAX_DRESSCODE = 8;
const FINISH_OPTIONS = [['SOLID', 'Warna polos'], ['GOLD', 'Tekstur emas'], ['SILVER', 'Tekstur perak']];
const sameDresscode = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const FIELDS = Object.keys(EMPTY);

function Field({ label, hint, error, children }) {
  return <label className="block text-xs font-medium text-[#c2b9a5]">
    {label}
    {children}
    {hint && !error && <span className="mt-1.5 block text-[11px] font-normal text-[#8d836f]">{hint}</span>}
    {error && <span className="mt-1.5 block text-[11px] font-normal text-rose-200">{error}</span>}
  </label>;
}

const inputClass = 'mt-2 block w-full rounded-xl border border-[#d3ae58]/20 bg-[#171615] px-3.5 py-2.5 text-sm text-[#f2ebd9] outline-none focus:border-[#d3ae58]/60 focus:ring-4 focus:ring-[#d3ae58]/15 [color-scheme:dark]';

export default function EventSettingsPage() {
  const [form, setForm] = useState(EMPTY);
  const [dresscode, setDresscode] = useState([...DEFAULT_DRESSCODE]);
  const [saved, setSaved] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useToastMessage('error');
  const [notice, setNotice] = useToastMessage('success');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    apiClient.get('/admin/event-settings')
      .then(({ data }) => { setSaved(data.data); setForm(Object.fromEntries(FIELDS.map((key) => [key, data.data[key] ?? '']))); setDresscode(data.data.dresscode?.length ? data.data.dresscode : [...DEFAULT_DRESSCODE]); })
      .catch((cause) => setError(cause.response?.data?.error?.message || 'Detail acara belum dapat dimuat.'))
      .finally(() => setLoading(false));
  }, []);

  const update = (key) => (event) => { setForm((current) => ({ ...current, [key]: event.target.value })); setNotice(''); };

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice(''); setFieldErrors({});
    try {
      const { data } = await apiClient.put('/admin/event-settings', { ...form, dresscode });
      setDresscode(data.data.dresscode);
      setSaved(data.data);
      setNotice('Detail acara tersimpan. Undangan langsung memakai data terbaru.');
    } catch (cause) {
      const details = cause.response?.data?.error?.details;
      if (Array.isArray(details)) setFieldErrors(Object.fromEntries(details.map((item) => [item.path, item.message])));
      setError(Array.isArray(details) ? 'Periksa kembali isian yang ditandai.' : cause.response?.data?.error?.message || 'Detail acara belum dapat disimpan.');
    } finally { setBusy(false); }
  }

  const preview = form.eventDate ? formatEventDay(form.eventDate) : null;
  const dirty = saved && (FIELDS.some((key) => (saved[key] ?? '') !== form[key]) || !sameDresscode(saved.dresscode || DEFAULT_DRESSCODE, dresscode));

  const updateColor = (index, patch) => { setDresscode((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item))); };
  const moveColor = (index, step) => setDresscode((current) => {
    const next = [...current];
    const target = index + step;
    if (target < 0 || target >= next.length) return current;
    [next[index], next[target]] = [next[target], next[index]];
    return next;
  });
  const removeColor = (index) => setDresscode((current) => (current.length > 1 ? current.filter((_, i) => i !== index) : current));
  const addColor = () => setDresscode((current) => (current.length < MAX_DRESSCODE ? [...current, { label: '', finish: 'SOLID', color: '#7a1022' }] : current));

  return <main className="bdg-luxe-page text-[#f5f0e5]">
    <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-10">
      <div className="mb-6"><p className="text-xs font-semibold uppercase tracking-[.2em] text-[#d3ae58]">Konfigurasi undangan</p><h1 className="mt-1 font-serif text-2xl font-semibold text-[#f2ebd9]">Detail acara</h1><p className="mt-1 max-w-2xl text-sm leading-6 text-[#b7ad98]">Tanggal, jam, lokasi, dresscode, dan musik yang tampil di halaman &ldquo;Book Your Calendar&rdquo; pada setiap undangan, termasuk file kalender untuk tamu. Waktu dalam WIB.</p></div>
      {loading ? <p className="text-sm text-[#a99c7e]">Memuat detail acara…</p> : <div className="grid gap-5 lg:grid-cols-[1.4fr_.9fr]">
        <form onSubmit={submit} className="rounded-2xl border border-[#d3ae58]/30 bg-[#201e1b]/90 p-5 sm:p-6">
          {saved?.isDefault && <p className="mb-4 rounded-lg border border-[#d3ae58]/25 bg-[#d3ae58]/[.07] px-3 py-2 text-xs leading-5 text-[#f0d68e]">Belum pernah disimpan. Data di bawah adalah nilai awal dari desain undangan. Periksa tahunnya, lalu simpan.</p>}
          {error && <p role="alert" className="mb-4 rounded-lg bg-rose-400/10 px-3 py-2 text-sm text-rose-100">{error}</p>}
          {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-300/10 px-3 py-2 text-sm text-emerald-100">{notice}</p>}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3"><Field label="Tanggal acara" error={fieldErrors.eventDate}><input required type="date" value={form.eventDate} onChange={update('eventDate')} className={inputClass} /></Field></div>
            <Field label="Jam mulai (WIB)" error={fieldErrors.startTime}><input required type="time" value={form.startTime} onChange={update('startTime')} className={inputClass} /></Field>
            <Field label="Jam selesai (WIB)" error={fieldErrors.endTime}><input required type="time" value={form.endTime} onChange={update('endTime')} className={inputClass} /></Field>
            <div className="hidden sm:block" />
            <div className="sm:col-span-3"><Field label="Nama tempat" error={fieldErrors.venueName}><input required maxLength={80} value={form.venueName} onChange={update('venueName')} className={inputClass} placeholder="Midaz" /></Field></div>
            <div className="sm:col-span-3"><Field label="Alamat lengkap" error={fieldErrors.venueAddress}><textarea required maxLength={300} rows={3} value={form.venueAddress} onChange={update('venueAddress')} className={inputClass} /></Field></div>
            <div className="sm:col-span-3"><Field label="Link Google Maps (opsional)" hint="Kosongkan untuk membuat link otomatis dari nama tempat dan alamat." error={fieldErrors.mapsUrl}><input type="url" maxLength={500} value={form.mapsUrl} onChange={update('mapsUrl')} className={inputClass} placeholder="https://maps.app.goo.gl/…" /></Field></div>
            <div className="sm:col-span-3 mt-2 border-t border-[#d3ae58]/15 pt-5">
              <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#d3ae58]">Dresscode</p>
              <p className="mt-1 text-xs leading-5 text-[#8d836f]">Ditampilkan di halaman Dresscode undangan. Maksimal {MAX_DRESSCODE} warna.</p>
            </div>
            <div className="sm:col-span-3"><Field label="Tema" hint="Tampil sebagai &quot;Theme: Gatsby&quot; di bawah judul Dresscode. Kosongkan untuk menyembunyikan." error={fieldErrors.dresscodeTheme}><input maxLength={60} value={form.dresscodeTheme} onChange={update('dresscodeTheme')} className={inputClass} placeholder="Gatsby" /></Field></div>
            <div className="sm:col-span-3"><Field label="Keterangan di bawah judul" hint="Contoh: Please Dress Accordingly. Kosongkan untuk menyembunyikan." error={fieldErrors.dresscodeNote}><input maxLength={80} value={form.dresscodeNote} onChange={update('dresscodeNote')} className={inputClass} /></Field></div>
            <div className="sm:col-span-3 space-y-2">
              {dresscode.map((item, index) => <div key={index} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#d3ae58]/15 bg-[#171615]/70 p-2.5">
                <DresscodeSwatch item={item} />
                <input aria-label={`Nama warna ${index + 1}`} required maxLength={30} value={item.label} placeholder="Nama warna" onChange={(event) => updateColor(index, { label: event.target.value })} className="min-w-0 flex-1 rounded-lg border border-[#d3ae58]/20 bg-[#141311] px-3 py-2 text-sm text-[#f2ebd9] outline-none focus:border-[#d3ae58]/60" />
                <select aria-label={`Jenis warna ${index + 1}`} value={item.finish} onChange={(event) => updateColor(index, { finish: event.target.value })} className="rounded-lg border border-[#d3ae58]/20 bg-[#141311] px-2 py-2 text-xs text-[#e7ddc5] outline-none [color-scheme:dark]">{FINISH_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                {item.finish === 'SOLID' && <input aria-label={`Pilih warna ${index + 1}`} type="color" value={item.color} onChange={(event) => updateColor(index, { color: event.target.value })} className="h-9 w-11 cursor-pointer rounded-lg border border-[#d3ae58]/20 bg-transparent p-0.5" />}
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => moveColor(index, -1)} disabled={index === 0} aria-label="Naikkan" className="rounded-md px-2 py-1 text-[#b7ad98] hover:text-[#f0d68e] disabled:opacity-30">↑</button>
                  <button type="button" onClick={() => moveColor(index, 1)} disabled={index === dresscode.length - 1} aria-label="Turunkan" className="rounded-md px-2 py-1 text-[#b7ad98] hover:text-[#f0d68e] disabled:opacity-30">↓</button>
                  <button type="button" onClick={() => removeColor(index)} disabled={dresscode.length === 1} aria-label={`Hapus ${item.label || 'warna'}`} className="rounded-md px-2 py-1 text-rose-300 hover:text-rose-200 disabled:opacity-30">✕</button>
                </div>
              </div>)}
              {fieldErrors.dresscode && <p className="text-[11px] text-rose-200">{fieldErrors.dresscode}</p>}
              {Object.entries(fieldErrors).filter(([key]) => key.startsWith('dresscode.')).slice(0, 1).map(([key, message]) => <p key={key} className="text-[11px] text-rose-200">Warna {Number(key.split('.')[1]) + 1}: {message}</p>)}
              {dresscode.length < MAX_DRESSCODE && <button type="button" onClick={addColor} className="w-full rounded-xl border border-dashed border-[#d3ae58]/40 px-3 py-2.5 text-sm text-[#e2c779] hover:bg-[#d3ae58]/[.06]">+ Tambah warna</button>}
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button disabled={busy || !dirty} className="rounded-xl bg-[#d3ae58] px-5 py-3 text-sm font-semibold text-[#211b0d] disabled:opacity-50">{busy ? 'Menyimpan…' : 'Simpan detail acara'}</button>
            {saved?.updatedAt && <span className="text-xs text-[#8d836f]">Terakhir disimpan {new Date(saved.updatedAt).toLocaleString('id-ID')}</span>}
          </div>
        </form>
        <aside className="h-fit rounded-2xl border border-[#d3ae58]/20 bg-[#171615]/80 p-5 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-[#8d836f]">Pratinjau di undangan</p>
          {preview ? <>
            <p className="mt-4 font-serif text-5xl text-[#e2c779]">{preview.day}<sup className="ml-1 text-base">{preview.suffix}</sup></p>
            <p className="mt-1 font-serif text-2xl italic text-[#f0d68e]">{preview.month} {preview.year}</p>
          </> : <p className="mt-4 text-sm text-[#8d836f]">Pilih tanggal</p>}
          <p className="mt-3 font-serif text-lg text-[#e2c779]">{form.startTime || '--:--'} - {form.endTime || '--:--'}</p>
          <p className="mt-4 font-serif text-lg text-[#f0d68e]">{form.venueName || 'Nama tempat'}</p>
          <p className="mt-1 text-xs leading-5 text-[#b7ad98]">{form.venueAddress || 'Alamat'}</p>
          <a href={ICS_URL} className="mt-5 inline-block text-xs text-[#d3ae58] underline underline-offset-4">Unduh file kalender (versi tersimpan)</a>
          <div className="mt-6 border-t border-[#d3ae58]/15 pt-5">
            <p className="font-serif text-xl text-[#f0d68e]">Dresscode</p>
            {form.dresscodeTheme?.trim() && <p className="mt-1 text-xs text-[#d9bf83]">Theme: <span className="text-xl text-[#f0d68e]" style={{ fontFamily: "'Great Vibes', cursive" }}>{form.dresscodeTheme.trim()}</span></p>}
            {form.dresscodeNote && <p className="mt-1 font-serif text-sm italic text-[#e2c779]">{form.dresscodeNote}</p>}
            <ul className="mx-auto mt-4 grid w-fit gap-2.5 text-left">{dresscode.map((item, index) => <li key={index} className="flex items-center gap-3 font-serif text-base text-[#e2c779]"><DresscodeSwatch item={item} />{item.label || '—'}</li>)}</ul>
          </div>
        </aside>
      </div>}
      {!loading && <InvitationMusicSettings />}
    </div>
  </main>;
}
