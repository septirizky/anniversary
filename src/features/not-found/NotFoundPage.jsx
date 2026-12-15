import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <section className="py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-[#d3ae58]">
        404
      </p>
      <h1 className="mt-3 text-3xl font-semibold">Halaman tidak ditemukan</h1>
      <Link className="mt-6 inline-block text-[#f0d68e] underline" to="/">
        Kembali ke beranda
      </Link>
    </section>
  );
}
