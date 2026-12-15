import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiClient } from '../../services/apiClient.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { ROLE_LABELS } from '../../auth/permissions.js';
import { useToastMessage } from '../../app/Toast.jsx';

const initialForm = { username: '', displayName: '', password: '', role: 'CHECKIN_OPERATOR' };
const roleOptions = Object.entries(ROLE_LABELS);

export default function StaffManagementPage() {
  const { staff } = useAuth();
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useToastMessage('error');
  const [message, setMessage] = useToastMessage('success');
  const [loading, setLoading] = useState(true);

  async function loadUsers() {
    setLoading(true);
    try {
      const { data } = await apiClient.get('/admin/users');
      setUsers(data.data.staff);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Daftar staf tidak dapat dimuat.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadUsers(); }, []);

  async function createUser(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiClient.post('/admin/users', form);
      setForm(initialForm);
      setMessage('Akun staf berhasil dibuat.');
      await loadUsers();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Akun tidak dapat dibuat.');
    }
  }

  async function changeAccess(user, field, value) {
    setError('');
    setMessage('');
    try {
      await apiClient.patch(`/admin/users/${user.id}`, { [field]: value });
      setMessage(`Akses ${user.displayName} diperbarui.`);
      await loadUsers();
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || 'Hak akses tidak dapat diperbarui.');
    }
  }

  return (
    <main className="min-h-screen bdg-luxe-page px-5 py-8 text-[#f5f0e5] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#d3ae58]">Administrator</p><h1 className="text-3xl font-semibold tracking-tight">Akun staf</h1><p className="mt-2 text-sm text-[#b7ad98]">Kelola identitas dan peran untuk tim operasional.</p></div>

        {error && <p className="mb-4 rounded-xl border border-rose-300/15 bg-rose-400/[0.08] px-4 py-3 text-sm text-rose-200" role="alert">{error}</p>}
        {message && <p className="mb-4 rounded-xl border border-[#d3ae58]/15 bg-[#d3ae58]/[0.07] px-4 py-3 text-sm text-[#f2ebd9]" role="status">{message}</p>}

        <section className="mb-8 rounded-2xl border border-[#d3ae58]/20 bg-[#1d1c19] p-5 sm:p-7">
          <h2 className="font-medium">Tambah akun</h2><p className="mb-5 mt-1 text-sm text-[#9e9279]">Gunakan password sementara yang kuat dan sampaikan secara aman kepada staf.</p>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={createUser}>
            <label className="text-sm text-[#c2b9a5]">Nama tampilan<input className="staff-input" onChange={(event) => setForm({ ...form, displayName: event.target.value })} required value={form.displayName} /></label>
            <label className="text-sm text-[#c2b9a5]">Username<input autoComplete="off" className="staff-input" onChange={(event) => setForm({ ...form, username: event.target.value })} required value={form.username} /></label>
            <label className="text-sm text-[#c2b9a5]">Password awal<input autoComplete="new-password" className="staff-input" minLength={12} onChange={(event) => setForm({ ...form, password: event.target.value })} required type="password" value={form.password} /></label>
            <label className="text-sm text-[#c2b9a5]">Role<select className="staff-input" onChange={(event) => setForm({ ...form, role: event.target.value })} value={form.role}>{roleOptions.map(([role, label]) => <option key={role} value={role}>{label}</option>)}</select></label>
            <button className="w-fit rounded-xl bg-[#f59a24] px-5 py-3 text-sm font-semibold text-[#241504] transition hover:bg-[#ffb64d] sm:col-span-2">Buat akun staf</button>
          </form>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#d3ae58]/20 bg-[#1d1c19]">
          <div className="border-b border-[#d3ae58]/15 px-5 py-4"><h2 className="font-medium">Daftar staf</h2></div>
          {loading ? <p className="p-6 text-sm text-[#9e9279]">Memuat akun…</p> : <div className="divide-y divide-[#d3ae58]/15">{users.map((user) => <article className="grid gap-4 px-5 py-5 sm:grid-cols-[1fr_auto_auto] sm:items-center" key={user.id}>
            <div><p className="font-medium">{user.displayName} {user.id === staff.id && <span className="ml-1 text-xs text-[#d3ae58]">Anda</span>}</p><p className="mt-1 text-xs text-[#9e9279]">@{user.username} · {user.isActive ? 'Aktif' : 'Nonaktif'}</p></div>
            <select aria-label={`Role ${user.displayName}`} className="rounded-lg border border-[#d3ae58]/20 bdg-luxe-page px-3 py-2 text-sm text-[#e7ddc5]" disabled={user.id === staff.id} onChange={(event) => changeAccess(user, 'role', event.target.value)} value={user.role}>{roleOptions.map(([role, label]) => <option key={role} value={role}>{label}</option>)}</select>
            <button className="rounded-lg border border-[#d3ae58]/20 px-3 py-2 text-sm text-[#c2b9a5] transition hover:border-[#d3ae58]/35 disabled:opacity-40" disabled={user.id === staff.id} onClick={() => changeAccess(user, 'isActive', !user.isActive)}>{user.isActive ? 'Nonaktifkan' : 'Aktifkan'}</button>
          </article>)}</div>}
        </section>
      </div>
    </main>
  );
}
