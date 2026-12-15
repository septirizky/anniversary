import { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { can, ROLE_LABELS } from '../auth/permissions.js';
import { NAVIGATION_GROUPS } from './navigation.js';

const COLLAPSE_KEY = 'bdg.sidebarCollapsed';

function useNavigationFor(role) {
  return useMemo(() => NAVIGATION_GROUPS
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.permission || can(role, item.permission)) }))
    .filter((group) => group.items.length), [role]);
}

// "Longest match wins" so /checkin and /checkin/admin don't both light up.
function resolveActivePath(groups, pathname) {
  let best = null;
  for (const { items } of groups) {
    for (const item of items) {
      if (item.external) continue;
      const matches = pathname === item.to || (!item.exact && pathname.startsWith(`${item.to}/`));
      if (matches && (!best || item.to.length > best.length)) best = item.to;
    }
  }
  return best;
}

function NavItem({ item, collapsed, active, onNavigate }) {
  const base = 'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors';
  const state = active
    ? 'bg-[#d3ae58]/[.14] font-semibold text-[#f0d68e]'
    : 'text-[#c2b9a5] hover:bg-[#d3ae58]/[.07] hover:text-[#f2ebd9]';
  const content = <>
    {active && <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[#d3ae58]" aria-hidden="true" />}
    <span className={`grid size-5 shrink-0 place-items-center text-base leading-none ${active ? 'text-[#f0d68e]' : 'text-[#a99c7e] group-hover:text-[#e3c978]'}`}>{item.icon}</span>
    {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
    {!collapsed && item.external && <span className="text-[10px] text-[#8d836f]" aria-hidden="true">↗</span>}
  </>;
  const title = collapsed ? item.label : undefined;
  if (item.external) {
    return <a href={item.to} target="_blank" rel="noreferrer" title={title} className={`${base} ${state}`} onClick={onNavigate}>{content}<span className="sr-only"> (tab baru)</span></a>;
  }
  return <NavLink to={item.to} title={title} aria-current={active ? 'page' : undefined} className={`${base} ${state}`} onClick={onNavigate}>{content}</NavLink>;
}

function Sidebar({ groups, activePath, collapsed, className = '', onNavigate }) {
  return <aside className={`h-full flex-col border-r border-[#d3ae58]/20 bg-[#151412] transition-[width] duration-200 ${collapsed ? 'w-[4.25rem]' : 'w-64'} ${className}`}>
    <Link to="/dashboard" onClick={onNavigate} className={`flex h-16 shrink-0 items-center gap-2.5 border-b border-[#d3ae58]/15 ${collapsed ? 'justify-center px-2' : 'px-3.5'}`} aria-label="Dashboard">
      <img src="/invitation/logo-25th.webp" alt="Bandar Djakarta 25th Anniversary" className={`shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,.5)] ${collapsed ? 'h-7 w-10' : 'h-10 w-[72px]'}`} />
      {!collapsed && <span className="min-w-0"><span className="block truncate text-sm font-semibold tracking-wide text-[#f5f0e5]">Anniversary</span><span className="block truncate text-xs text-[#b5a783]">Staff workspace</span></span>}
    </Link>
    <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3" aria-label="Navigasi utama">
      {groups.map((group, index) => <div key={group.group ?? `section-${index}`} className="space-y-0.5">
        {group.group && (collapsed
          ? <div className="mx-3 my-3 h-px bg-[#d3ae58]/15" aria-hidden="true" />
          : <p className="px-3 pb-1.5 pt-4 text-[10px] font-semibold uppercase tracking-[.18em] text-[#8d836f]">{group.group}</p>)}
        {group.items.map((item) => <NavItem key={item.to} item={item} collapsed={collapsed} active={item.to === activePath} onNavigate={onNavigate} />)}
      </div>)}
    </nav>
    {!collapsed && <p className="border-t border-[#d3ae58]/15 px-4 py-3 text-[11px] text-[#8d836f]">BDG Anniversary Experience</p>}
  </aside>;
}

export default function StaffLayout() {
  const { staff, logout } = useAuth();
  const { pathname } = useLocation();
  const groups = useNavigationFor(staff.role);
  const activePath = resolveActivePath(groups, pathname);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the mobile drawer on route change (render-time, no effect).
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) { setSeenPath(pathname); if (mobileOpen) setMobileOpen(false); }

  const toggleCollapsed = () => setCollapsed((value) => { localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1'); return !value; });
  const onMenu = () => (window.matchMedia('(min-width: 1024px)').matches ? toggleCollapsed() : setMobileOpen(true));

  return <div className="flex h-screen w-full overflow-hidden bg-[#171615] text-[#f5f0e5]">
    <Sidebar groups={groups} activePath={activePath} collapsed={collapsed} className="hidden lg:flex" />

    {mobileOpen && <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      <Sidebar groups={groups} activePath={activePath} collapsed={false} className="absolute left-0 top-0 z-10 flex shadow-[0_0_40px_rgba(0,0,0,.5)]" onNavigate={() => setMobileOpen(false)} />
    </div>}

    <div className="flex min-w-0 flex-1 flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#d3ae58]/20 bg-[#171615]/95 px-3 backdrop-blur sm:px-6">
        <button type="button" onClick={onMenu} aria-label="Buka/tutup sidebar" className="grid size-9 place-items-center rounded-lg text-lg text-[#c2b9a5] transition hover:bg-[#d3ae58]/10 hover:text-[#f0d68e]">☰</button>
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="hidden text-right sm:block"><p className="text-sm font-medium">{staff.displayName}</p><p className="text-xs text-[#d3ae58]">{ROLE_LABELS[staff.role]}</p></div>
          <div className="grid size-9 place-items-center rounded-full border border-[#d3ae58]/40 bg-[#d3ae58]/10 text-sm font-semibold text-[#f0d68e]">{staff.displayName.slice(0, 1).toUpperCase()}</div>
          <button onClick={logout} className="rounded-lg border border-[#d3ae58]/35 px-3 py-2 text-sm text-[#e7ddc5] transition hover:border-[#f0d68e] hover:bg-[#d3ae58]/10">Keluar</button>
        </div>
      </header>
      <div className="bdg-brand-stripe shrink-0" aria-hidden="true" />
      <div className="staff-layout-content min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </div>
    </div>
  </div>;
}
