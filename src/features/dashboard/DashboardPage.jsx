import { Link } from 'react-router';
import { useAuth } from '../../auth/AuthContext.jsx';
import { can, ROLE_LABELS } from '../../auth/permissions.js';
import { NAVIGATION_GROUPS } from '../../app/navigation.js';
import AdminOverviewPanel from './AdminOverviewPanel.jsx';

export default function DashboardPage() {
  const { staff } = useAuth();
  const isAdmin = staff.role === 'ADMIN';
  // Non-admin roles have no overview panel, so give them quick shortcuts instead.
  const shortcuts = isAdmin ? [] : NAVIGATION_GROUPS
    .flatMap((group) => group.items)
    .filter((item) => item.permission && can(staff.role, item.permission));

  return <main className="bdg-luxe-page text-[#f5f0e5]">
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
      <section className="mb-8 flex flex-col justify-between gap-6 sm:flex-row sm:items-end"><div><p className="mb-3 text-xs font-semibold uppercase tracking-[.24em] text-[#d3ae58]">Ruang operasional</p><h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Halo, {staff.displayName.split(' ')[0]}.</h1><p className="mt-3 max-w-xl text-sm leading-6 text-[#c2b9a5]">Selamat datang di workspace BDG Anniversary Experience. Gunakan menu di samping untuk membuka modul sesuai akses akun Anda.</p></div><span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#d3ae58]/45 bg-[#d3ae58]/[.08] px-3.5 py-2 text-xs font-semibold text-[#f0d68e]"><span className="size-1.5 rounded-full bg-[#d3ae58]" />{ROLE_LABELS[staff.role]}</span></section>
      {isAdmin && <AdminOverviewPanel />}
      {!isAdmin && (shortcuts.length
        ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{shortcuts.map((item) => {
          const className = 'group flex items-center gap-4 rounded-2xl border border-[#d3ae58]/25 bg-[#201e1b]/90 p-5 transition hover:border-[#d3ae58]/65 hover:bg-[#26231e]';
          const body = <><span className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#d3ae58]/30 bg-[#d3ae58]/[.08] text-lg text-[#e3c978]">{item.icon}</span><span className="flex-1 font-semibold text-[#f2ebd9]">{item.label}</span><span className="text-[#d3ae58]">{item.external ? '↗' : '→'}</span></>;
          return item.external
            ? <a key={item.to} href={item.to} target="_blank" rel="noreferrer" className={className}>{body}</a>
            : <Link key={item.to} to={item.to} className={className}>{body}</Link>;
        })}</div>
        : <div className="rounded-2xl border border-dashed border-[#d3ae58]/30 p-8 text-center text-sm text-[#b7ad98]">Belum ada akses operasional yang ditetapkan untuk akun ini.</div>)}
      <p className="mt-10 text-xs text-[#8d836f]">Akses diperiksa kembali oleh server pada setiap permintaan.</p>
    </div>
  </main>;
}
