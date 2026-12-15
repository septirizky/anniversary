import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { apiClient } from '../../services/apiClient.js';
import CheckinPage from './CheckinPage.jsx';

// Public check-in desk: volunteers open the link an admin shared and scan without logging in.
// The token is sent as X-Desk-Token on every request; the server checks it is active.
export default function DeskCheckinPage() {
  const { token } = useParams();
  const [desk, setDesk] = useState(null);
  const [error, setError] = useState('');

  const api = useMemo(() => {
    const withToken = (config = {}) => ({ ...config, headers: { ...(config.headers || {}), 'X-Desk-Token': token } });
    return {
      get: (url, config) => apiClient.get(url, withToken(config)),
      post: (url, body, config) => apiClient.post(url, body, withToken(config)),
    };
  }, [token]);

  useEffect(() => {
    api.get('/desk/me')
      .then(({ data }) => setDesk(data.data.desk))
      .catch((cause) => setError(cause.response?.data?.error?.message || 'Link meja check-in tidak dapat dibuka. Periksa koneksi lalu muat ulang.'));
  }, [api]);

  if (error) return <main className="grid min-h-screen place-items-center bdg-luxe-page px-6 text-center text-[#f5f0e5]"><div className="max-w-md"><img src="/invitation/logo-25th.webp" alt="25th Anniversary Bandar Djakarta" className="mx-auto h-16 w-auto" /><h1 className="mt-6 text-2xl font-semibold">Link tidak dapat dipakai</h1><p className="mt-3 text-sm leading-6 text-[#b7ad98]">{error}</p></div></main>;
  if (!desk) return <main className="grid min-h-screen place-items-center bdg-luxe-page text-sm text-[#b7ad98]">Memeriksa link meja…</main>;

  return <CheckinPage api={api} basePath="/desk/checkins" desk={desk} />;
}
