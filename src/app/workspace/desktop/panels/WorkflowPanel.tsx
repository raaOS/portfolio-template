'use client';

import DesignPhilosophyForm from '@/components/admin/about/DesignPhilosophyForm';

export default function WorkflowPanel() {
  return (
    <div className="ws-modal-root mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <header className="space-y-1">
        <h2
          className="text-xl font-bold tracking-tight text-[#0D0D10]"
          title="Atur tahapan proses kerjamu yang tampil di tab Design Thinking pada jendela About Me (macOS) dan panel About. Bisa disembunyikan kapan saja jika tidak dibutuhkan."
        >
          Cara Kerja
        </h2>
        <p className="sr-only">
          Atur tahapan proses kerjamu yang tampil di tab Design Thinking pada jendela About Me
          (macOS) dan panel About. Bisa disembunyikan kapan saja jika tidak dibutuhkan.
        </p>
      </header>

      <DesignPhilosophyForm />
    </div>
  );
}
