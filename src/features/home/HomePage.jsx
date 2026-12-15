import { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';

export default function HomePage() {
  const [health, setHealth] = useState({ status: 'checking' });

  useEffect(() => {
    let active = true;

    apiClient
      .get('/health')
      .then(({ data }) => {
        if (active) setHealth(data.data);
      })
      .catch((error) => {
        if (active) {
          setHealth(error.response?.data?.data ?? { status: 'unavailable' });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const statusLabel =
    health.status === 'checking'
      ? 'Memeriksa backend…'
      : health.status === 'ok'
        ? `Backend siap · MongoDB ${health.dependencies?.mongodb ?? 'unknown'}`
        : health.status === 'degraded'
          ? `Backend berjalan · MongoDB ${health.dependencies?.mongodb ?? 'belum siap'}`
          : 'Backend belum tersedia';

  return (
    <section className="grid min-h-[55vh] content-center gap-8 md:grid-cols-[1.2fr_0.8fr]">
      <div className="max-w-2xl">
        <p className="mb-4 text-sm font-medium uppercase tracking-[0.24em] text-blue-300">
          Bandar Djakarta Group
        </p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-6xl">
          Anniversary Experience
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
          Fondasi aplikasi siap untuk pengembangan bertahap sesuai dokumen
          kebutuhan dan rancangan teknis.
        </p>
      </div>
      <aside className="self-center rounded-2xl border border-white/10 bg-white/[0.04] p-6">
        <p className="text-sm text-slate-400">Status layanan</p>
        <p className="mt-2 font-medium" aria-live="polite">
          {statusLabel}
        </p>
        <p className="mt-4 text-sm leading-6 text-slate-400">
          Periksa konfigurasi backend dan koneksi MongoDB bila layanan belum
          tersedia.
        </p>
      </aside>
    </section>
  );
}
