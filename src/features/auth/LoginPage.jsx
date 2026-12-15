import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../auth/AuthContext.jsx';
import { useToastMessage } from '../../app/Toast.jsx';

export default function LoginPage() {
  const { staff, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useToastMessage('error');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && staff) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(form);
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Tidak dapat masuk. Periksa koneksi dan coba kembali.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative grid min-h-screen overflow-hidden bdg-luxe-page px-5 py-10 text-[#f5f0e5] lg:grid-cols-[1.1fr_0.9fr] lg:px-14">
      <div className="pointer-events-none absolute -left-40 top-[-15rem] h-[38rem] w-[38rem] rounded-full bg-[#d3ae58]/10 blur-[100px]" />
      <section className="relative flex flex-col justify-between py-3 lg:py-8">
        <a className="flex w-fit items-center gap-3 text-sm font-semibold tracking-wide" href="/">
          <img src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" className="h-12 w-auto shrink-0 drop-shadow-[0_3px_8px_rgba(0,0,0,.45)]" />
          <span>ANNIVERSARY EXPERIENCE</span>
        </a>
        <div className="my-14 max-w-xl lg:my-0">
          <p className="mb-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.28em] text-[#d3ae58]"><span className="h-px w-8 bg-[#d3ae58]/70" /> Bandar Djakarta Group</p>
          <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">Make every moment<br /><span className="text-[#d3ae58]">count together.</span></h1>
          <p className="mt-6 max-w-md text-base leading-7 text-[#b7ad98]">Ruang kerja tim untuk menyambut dan mengelola perayaan anniversary BDG.</p>
        </div>
        <p className="hidden text-xs text-[#8d836f] lg:block">BDG Anniversary Experience <span className="mx-2 text-[#8d836f]">/</span> Staff access</p>
      </section>

      <section className="relative flex items-center justify-center lg:justify-end">
        <div className="w-full max-w-md rounded-3xl border border-white/[0.09] bg-[#1d1c19]/90 p-7 shadow-2xl shadow-black/20 backdrop-blur sm:p-10">
          <div className="mb-8">
            <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-[#d3ae58]/10 text-[#f0d68e]"><svg viewBox="0 0 24 24" fill="none" className="size-6" stroke="currentColor" strokeWidth="1.7"><path d="M15 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/><path d="M19 8h2m-1-1v2"/></svg></div>
            <h2 className="text-2xl font-semibold tracking-tight">Selamat datang</h2>
            <p className="mt-2 text-sm text-[#b7ad98]">Masuk menggunakan akun staf Anda.</p>
          </div>
          <form className="space-y-5" onSubmit={handleSubmit}>
            <label className="block text-sm font-medium text-[#c2b9a5]">Username
              <input autoComplete="username" autoFocus className="mt-2 w-full rounded-xl border border-[#d3ae58]/20 bdg-luxe-page px-4 py-3.5 text-[#f5f0e5] outline-none transition placeholder:text-[#8d836f] focus:border-[#d3ae58]/60 focus:ring-4 focus:ring-[#d3ae58]/15" onChange={(event) => setForm({ ...form, username: event.target.value })} placeholder="Masukkan username" required value={form.username} />
            </label>
            <label className="block text-sm font-medium text-[#c2b9a5]">Password
              <input autoComplete="current-password" className="mt-2 w-full rounded-xl border border-[#d3ae58]/20 bdg-luxe-page px-4 py-3.5 text-[#f5f0e5] outline-none transition placeholder:text-[#8d836f] focus:border-[#d3ae58]/60 focus:ring-4 focus:ring-[#d3ae58]/15" onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Masukkan password" required type="password" value={form.password} />
            </label>
            {error && <p className="rounded-xl border border-rose-300/15 bg-rose-400/[0.08] px-4 py-3 text-sm text-rose-200" role="alert">{error}</p>}
            <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f59a24] px-4 py-3.5 font-semibold text-[#241504] transition hover:bg-[#ffb64d] focus:outline-none focus:ring-4 focus:ring-orange-300/25 disabled:cursor-wait disabled:opacity-60" disabled={submitting} type="submit">
              {submitting ? 'Memeriksa akun…' : 'Masuk ke dashboard'}
              {!submitting && <span aria-hidden="true">→</span>}
            </button>
          </form>
          <p className="mt-7 border-t border-[#d3ae58]/15 pt-5 text-xs leading-5 text-[#9e9279]">Akses ini khusus untuk staf BDG. Aktivitas akun tercatat untuk keamanan operasional.</p>
        </div>
      </section>
    </main>
  );
}
