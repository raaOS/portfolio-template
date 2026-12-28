'use client';

import { useState } from 'react';
import AlurBisnisDiagram from './AlurBisnisDiagram';
import { CATATAN_SOP, PETA_ASET, type BizActor, type BizNode } from './bizMapContent';
import QuietDisclosure from '@/components/admin/QuietDisclosure';

const ACTORS: { id: BizActor | 'semua'; label: string }[] = [
  { id: 'semua', label: 'Semua pelaku' },
  { id: 'pembeli', label: 'Pembeli' },
  { id: 'sistem', label: 'Sistem' },
  { id: 'owner', label: 'Owner' },
  { id: 'kunci', label: 'Langkah kunci' },
];

/**
 * Peta Bisnis — alur jualan & peta aset (app `petaBisnis`, zona Sistem Owner,
 * ownerOnly). Pindah penuh dari portal PENGELOLA_KLIEN di v1.3.79 setelah flow
 * berubah (deferred R2, v1.3.78). Alur dirender sebagai diagram SVG berwarna
 * (`AlurBisnisDiagram`); konten ada di `bizMapContent.ts` (sumber tunggal).
 */

export default function PetaBisnisPanel() {
  const [actorFilter, setActorFilter] = useState<BizActor | 'semua'>('semua');
  const [picked, setPicked] = useState<BizNode | null>(null);

  return (
    <div className="h-full overflow-y-auto px-5 pb-6 pt-4">
      <section aria-label="Alur Bisnis">
        <h3 className="text-sm font-semibold text-slate-700">Alur Jualan</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {ACTORS.map((actor) => {
            const active = actorFilter === actor.id;
            return (
              <button
                key={actor.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActorFilter(actor.id)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  active
                    ? 'border-slate-800 bg-slate-800 text-white'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {actor.label}
              </button>
            );
          })}
        </div>
        <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2">
          <AlurBisnisDiagram
            actorFilter={actorFilter}
            selectedHead={picked?.head ?? null}
            onSelect={setPicked}
          />
        </div>
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          {picked ? (
            <>
              <p className="text-xs font-bold text-slate-700">{picked.head}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-slate-600">{picked.lines.join(' ')}</p>
            </>
          ) : (
            <p className="text-[12px] text-slate-500">
              Ketuk satu kotak untuk membaca langkahnya. Filter pelaku meredupkan kotak lain. Panah bergerak mengikuti alur.
            </p>
          )}
        </div>
        <div className="mt-3">
          <QuietDisclosure summary="Keterangan alur">
            Deploy hari-1 tanpa media, klien aktivasi via wizard, owner menyelesaikan setup.
            Deteksi QRIS memindah struk ke Dicek, tidak mengaktifkan. Batal dan refund adalah cabang terpisah:
            uang tidak kembali otomatis, bukti ditahan sampai bukti transfer balik diunggah.
            Panah fase bergerak; kotak diwarnai per pelaku.
          </QuietDisclosure>
        </div>
      </section>

      <section aria-label="Peta Aset" className="mt-6">
        <h3 className="text-sm font-semibold text-slate-700">Peta Aset</h3>
        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
          {PETA_ASET.map((group) => (
            <div key={group.label} className="rounded-xl border border-slate-200 bg-white/70 p-3">
              <p className="text-xs font-bold text-slate-700" title={group.hint || undefined}>
                {group.label}
              </p>
              <ul className="mt-2 space-y-1">
                {group.items.map((item) => (
                  <li key={item} className="flex gap-1.5 text-[11px] leading-snug text-slate-600">
                    <span aria-hidden className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Catatan SOP" className="mt-6">
        <QuietDisclosure summary="Catatan SOP">
          <ul className="space-y-1.5">
            {CATATAN_SOP.map((note) => (
              <li key={note} className="flex gap-1.5 text-[11px] leading-snug text-slate-600">
                <span aria-hidden className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </QuietDisclosure>
      </section>
    </div>
  );
}
