import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthContext.jsx';
import { can } from './permissions.js';

export default function ProtectedRoute({ permission }) {
  const { staff, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="grid min-h-screen place-items-center text-sm text-slate-400">Memeriksa sesi…</div>;
  }
  if (!staff) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (permission && !can(staff.role, permission)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
