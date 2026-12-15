import Link from 'next/link';
import { NotFoundAnimation } from '@/components/shared/NotFoundAnimation';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center overflow-hidden bg-white px-4 py-10 text-center text-neutral-900">
      <div className="h-[min(50vh,380px)] w-[min(90vw,560px)]">
        <NotFoundAnimation />
      </div>
      <h1 className="mt-4 text-xl font-semibold tracking-tight text-neutral-900">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-1.5 max-w-sm text-sm text-neutral-600">
        Periksa kembali alamat halaman atau kembali ke beranda.
      </p>
      <Link
        href="/"
        className="mt-5 inline-flex items-center justify-center rounded-lg border border-black/10 bg-neutral-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-neutral-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
      >
        Kembali ke beranda
      </Link>
    </main>
  );
}
