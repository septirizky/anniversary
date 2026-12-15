import '@fontsource/dm-serif-display/400.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { apiClient } from '../../services/apiClient.js';
import { useToastMessage } from '../../app/Toast.jsx';
import CharacterPicker from './CharacterPicker.jsx';
import { invitationPathFor, rememberParticipants } from '../play/participantDevice.js';
import { characterEmoji } from './characterArt.jsx';

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const maxBytes = 5 * 1024 * 1024;

const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const MAX_PHOTO_SIDE = 1280;

const canvasBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

async function loadImage(file) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fall back below */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally { URL.revokeObjectURL(url); }
}

async function shrinkPhoto(file) {
  const image = await loadImage(file);
  const width = image.width; const height = image.height;
  const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close?.();
  let blob = await canvasBlob(canvas, 'image/webp', 0.82);
  if (!blob || blob.type !== 'image/webp') blob = await canvasBlob(canvas, 'image/jpeg', 0.85);
  if (!blob || (blob.size >= file.size && scale === 1)) return file;
  const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const name = `${(file.name || 'photo').replace(/\.[^.]+$/, '')}.${extension}`;
  return new File([blob], name, { type: blob.type, lastModified: Date.now() });
}

export default function ParticipantProfilePage() {
  const { token } = useParams();
  const [profile, setProfile] = useState(null);
  const [characters, setCharacters] = useState([]);
  const [characterId, setCharacterId] = useState('');
  const [savingCharacter, setSavingCharacter] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [consent, setConsent] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useToastMessage('error');
  const [message, setMessage] = useToastMessage('success');
  const fileInput = useRef(null);
  const authHeaders = { Authorization: `Participant ${token}` };

  const loadProfile = useCallback(async () => {
    const { data } = await apiClient.get('/participants/me', { headers: authHeaders });
    setProfile(data.data);
    rememberParticipants([{ token, fullName: data.data.participant.fullName, participantCode: data.data.participant.participantCode, character: data.data.participant.character || null }]);
    setCharacterId(data.data.participant.character?.id || '');
  }, [token]);

  useEffect(() => { loadProfile().catch((requestError) => setError(requestError.response?.data?.error?.message || 'Profil peserta tidak tersedia.')); }, [loadProfile]);
  useEffect(() => { apiClient.get('/characters').then(({ data }) => setCharacters(data.data.characters || [])).catch(() => {}); }, []);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  // Photos are made small on the phone before upload (max 1280 px, WebP, or JPEG where the
  // browser cannot write WebP). The server cannot always resize (see photo.validation.js),
  // and phone photos of 3–5 MB made the leaderboard slow to load.
  async function selectFile(event) {
    const file = event.target.files?.[0];
    setError(''); setMessage(''); setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    if (!file) return;
    if (!allowedTypes.has(file.type)) { setError('Pilih file JPEG, PNG, atau WebP.'); event.target.value = ''; return; }
    if (file.size > MAX_SOURCE_BYTES) { setError('Ukuran foto maksimal 25 MB.'); event.target.value = ''; return; }
    let ready = file;
    try { ready = await shrinkPhoto(file); } catch { /* keep the original; the server still validates it */ }
    if (ready.size > maxBytes) { setError('Foto terlalu besar. Pilih foto lain (maksimal 5 MB).'); event.target.value = ''; return; }
    setSelectedFile(ready);
    setPreviewUrl(URL.createObjectURL(ready));
  }

  async function upload(event) {
    event.preventDefault(); setError(''); setMessage(''); setProgress(0);
    if (!selectedFile) { setError('Pilih foto yang ingin diunggah.'); return; }
    if (!consent) { setError('Setujui penggunaan foto untuk kebutuhan acara sebelum melanjutkan.'); return; }
    const form = new FormData();
    form.append('photo', selectedFile, selectedFile.name);
    form.append('consentAccepted', 'true');
    setBusy(true);
    try {
      const { data } = await apiClient.post('/participants/me/photo', form, {
        headers: authHeaders,
        onUploadProgress: ({ loaded, total }) => { if (total) setProgress(Math.round((loaded / total) * 100)); },
      });
      setProfile((current) => current ? { ...current, photo: data.data.photo, hasPhotoConsent: true } : current);
      setMessage(data.data.cleanupPending ? 'Foto baru tersimpan. Pembersihan file lama akan dicoba kembali oleh server.' : 'Foto berhasil disimpan.');
      setSelectedFile(null); setPreviewUrl(''); setConsent(false);
      if (fileInput.current) fileInput.current.value = '';
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Foto gagal disimpan. Foto sebelumnya tetap digunakan.');
    } finally { setBusy(false); }
  }

  async function removePhoto() {
    setError(''); setMessage(''); setBusy(true);
    try { await apiClient.delete('/participants/me/photo', { headers: authHeaders }); setProfile((current) => current ? { ...current, photo: null, hasPhotoConsent: false } : current); setMessage('Foto dihapus. Karakter seafood akan digunakan sebagai identitas visual.'); }
    catch (requestError) { setError(requestError.response?.data?.error?.message || 'Foto tidak dapat dihapus.'); }
    finally { setBusy(false); }
  }

  async function saveCharacter(event) {
    event.preventDefault();
    if (!characterId) { setError('Pilih karakter seafood terlebih dahulu.'); return; }
    setError(''); setMessage(''); setSavingCharacter(true);
    try {
      const { data } = await apiClient.put('/participants/me/character', { characterId }, { headers: authHeaders });
      setProfile((current) => current ? { ...current, participant: { ...current.participant, character: { ...data.data.character, id: data.data.character.id } } } : current);
      setMessage('Karakter seafood berhasil dipilih.');
    } catch (requestError) { setError(requestError.response?.data?.error?.message || 'Karakter tidak dapat dipilih. Coba karakter lain.'); }
    finally { setSavingCharacter(false); }
  }

  const currentPhoto = profile?.photo?.url;
  const preview = previewUrl || currentPhoto;
  const fileSizeText = selectedFile ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · ${selectedFile.type.replace('image/', '').toUpperCase()}` : 'JPEG, PNG, atau WebP · otomatis diperkecil sebelum diunggah';

  return <main className="min-h-screen participant-gold px-4 py-8 text-[#f5f0e5] sm:px-6 sm:py-12"><div className="mx-auto max-w-2xl"><Link to={invitationPathFor(token)} className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#d3ae58]/30 px-3.5 py-2 text-xs font-semibold text-[#e7ddc5] hover:border-[#f0d68e]/60 hover:text-[#f0d68e]"><span aria-hidden="true">←</span>Kembali ke undangan</Link><header className="mb-7 text-center"><img src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" className="mx-auto block h-16 w-auto drop-shadow-[0_4px_12px_rgba(0,0,0,.45)]" /><p className="mt-5 text-xs font-semibold uppercase tracking-[.22em] text-[#d3ae58]">Participant profile</p><h1 className="mt-2 text-3xl font-semibold">Foto peserta</h1><p className="mt-2 text-sm text-[#b7ad98]">Tambahkan foto untuk melengkapi profil acara.</p></header>
      {error && <p role="alert" className="mb-5 rounded-xl border border-rose-300/20 bg-rose-300/[.05] p-3 text-sm text-rose-200">{error}</p>}
      {message && <p role="status" className="mb-5 rounded-xl border border-[#d3ae58]/15 bg-[#d3ae58]/[.05] p-3 text-sm text-[#f2ebd9]">{message}</p>}
      {!profile ? <div className="rounded-2xl border border-[#d3ae58]/25 bg-[#201e1b]/90 p-7 text-center text-sm text-[#b7ad98]">{error ? 'Periksa tautan profil peserta.' : 'Memuat profil…'}</div> : <section className="overflow-hidden rounded-3xl border border-[#d3ae58]/20 bg-[#201e1b]/90"><div className="grid gap-6 p-5 sm:grid-cols-[200px_1fr] sm:p-7"><div className="flex flex-col items-center"><div className="grid aspect-square w-full max-w-[220px] place-items-center overflow-hidden rounded-2xl border border-[#d3ae58]/25 participant-gold">{preview ? <img src={preview} alt={selectedFile ? 'Preview foto yang akan diunggah' : 'Foto profil peserta'} className="h-full w-full object-cover"/> : <div className="px-4 text-center"><span className="text-5xl">{characterEmoji(profile.participant.character)}</span><p className="mt-3 text-sm text-[#b7ad98]">{profile.participant.character?.name || 'Karakter seafood'}</p></div>}</div>{selectedFile && <p className="mt-3 text-center text-xs text-[#f0d68e]">Preview sebelum upload</p>}</div><div><p className="text-xs uppercase tracking-wider text-[#9e9279]">Peserta</p><h2 className="mt-1 text-xl font-semibold">{profile.participant.fullName}</h2><p className="mt-1 text-sm text-[#b7ad98]">{profile.participant.participantCode} · {profile.participant.character?.name || 'BDG Anniversary'}</p>
      <form className="mt-5" onSubmit={upload}><label className="block text-sm font-medium text-[#e7ddc5]">{currentPhoto ? 'Ganti foto' : 'Pilih foto'}<input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={selectFile} className="mt-2 block w-full cursor-pointer rounded-xl border border-[#d3ae58]/25 participant-gold p-3 text-sm text-[#c2b9a5] file:mr-3 file:rounded-lg file:border-0 file:bg-[#d3ae58]/10 file:px-3 file:py-2 file:font-medium file:text-[#f2ebd9]"/></label><p className="mt-2 text-xs text-[#9e9279]">{fileSizeText}</p><label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-[#d3ae58]/20 bg-[#d3ae58]/[.03] p-3.5 text-sm leading-5 text-[#c2b9a5]"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1 size-4 accent-[#d3ae58]"/><span>Saya menyetujui foto ini digunakan untuk kebutuhan acara, termasuk tampilan leaderboard dan Lucky Draw. Persetujuan ini dicatat saat foto berhasil dikirim.</span></label>{busy && <div className="mt-4"><div className="mb-1 flex justify-between text-xs text-[#b7ad98]"><span>Mengunggah dan memproses foto…</span><span>{progress}%</span></div><progress value={progress} max="100" className="h-2 w-full accent-[#d3ae58]"/></div>}<button disabled={busy || !selectedFile} className="mt-4 w-full rounded-xl bg-[#d3ae58] px-4 py-3 font-semibold text-[#211b0d] disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Menyimpan…' : currentPhoto ? 'Ganti foto' : 'Unggah foto'}</button>{currentPhoto && <button type="button" onClick={removePhoto} disabled={busy} className="mt-2 w-full rounded-xl border border-[#d3ae58]/25 px-4 py-3 text-sm text-[#c2b9a5] disabled:opacity-50">Hapus foto</button>}</form>
      <form onSubmit={saveCharacter} className="mt-6 rounded-xl border border-[#d3ae58]/25 bg-[#171615] p-4"><p className="text-sm font-medium text-[#f0d68e]">Seafood character</p><CharacterPicker characters={characters} value={characterId} onChange={setCharacterId} current={profile.participant.character} /><button disabled={savingCharacter || !characterId || characterId === profile.participant.character?.id} className="character-picker-save mt-3 w-full rounded-lg bg-[#d3ae58] px-4 py-2.5 text-sm font-semibold text-[#261d0c] disabled:opacity-50">{savingCharacter ? 'Saving…' : characterId && characterId === profile.participant.character?.id ? 'This is your character' : profile.participant.character ? 'Change to this character' : 'Choose this character'}</button></form>{profile.photo?.consentAcceptedAt && <p className="mt-4 text-xs text-[#9e9279]">Persetujuan foto tercatat pada {new Date(profile.photo.consentAcceptedAt).toLocaleString('id-ID')}.</p>}</div></div><footer className="border-t border-[#d3ae58]/18 px-5 py-4 text-center text-xs leading-5 text-[#9e9279] sm:px-7">Foto disimpan privat. Tautan akses foto hanya berlaku sementara dan tidak dibagikan secara publik.</footer></section>}
      <p className="mt-6 text-center"><span className="text-xs text-[#8d836f]">BDG Anniversary Experience</span></p><Link to={invitationPathFor(token)} className="mt-6 block text-center text-sm text-[#f0d68e]">← Kembali ke undangan</Link></div></main>;
}
