// Form "Buat Pesanan" (alur chat-first) di panel Pesanan.
// JSX dipindah apa adanya dari `OrdersPanel.tsx`.

import React from 'react';
import { X } from 'lucide-react';
import { TEMPLATES } from '@/lib/templates/registry';
import type { CreateOrderFormState } from './ordersPanelTypes';

interface CreateOrderFormProps {
  form: CreateOrderFormState;
  setForm: React.Dispatch<React.SetStateAction<CreateOrderFormState>>;
  onToggleTemplate: (templateId: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onClose: () => void;
  isCreating: boolean;
}

export function CreateOrderForm({
  form,
  setForm,
  onToggleTemplate,
  onSubmit,
  onClose,
  isCreating,
}: CreateOrderFormProps) {
  return (
    <form onSubmit={onSubmit} className="shrink-0 border-b border-gray-100 bg-blue-50/40 px-6 py-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-gray-800">Buat Pesanan Baru (Alur Chat)</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup form buat pesanan"
          className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-white hover:text-gray-600"
        >
          <X size={16} />
        </button>
      </div>
      <p className="mt-1 text-xs text-gray-500">
        Setelah deal di WhatsApp: isi data pembeli di sini, lalu <b>salin link checkout</b> dan kirim
        ke pembeli. Link hanya tampil satu kali.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="block text-xs text-gray-600">
          Nama pembeli *
          <input
            required
            value={form.buyerName}
            onChange={(event) => setForm((prev) => ({ ...prev, buyerName: event.target.value }))}
            placeholder="Budi Santoso"
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500"
          />
        </label>
        <label className="block text-xs text-gray-600">
          Email pembeli *
          <input
            required
            type="email"
            value={form.buyerEmail}
            onChange={(event) => setForm((prev) => ({ ...prev, buyerEmail: event.target.value }))}
            placeholder="budi@mail.com"
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500"
          />
        </label>
        <label className="block text-xs text-gray-600">
          WhatsApp pembeli *
          <input
            required
            value={form.buyerWhatsapp}
            onChange={(event) => setForm((prev) => ({ ...prev, buyerWhatsapp: event.target.value }))}
            placeholder="0812xxxxxxx"
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500"
          />
        </label>
        <label className="block text-xs text-gray-600">
          Slug (opsional — otomatis dari nama)
          <input
            value={form.desiredSlug}
            onChange={(event) => setForm((prev) => ({ ...prev, desiredSlug: event.target.value }))}
            placeholder="budi-portfolio"
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-800 outline-none transition-colors focus:border-blue-500"
          />
        </label>
        <fieldset className="text-xs text-gray-600 sm:col-span-2">
          <legend className="block text-xs text-gray-600">
            Template (boleh lebih dari satu — satu tagihan)
          </legend>
          <div className="mt-1 flex flex-wrap gap-3">
            {TEMPLATES.map((template) => (
              <label
                key={template.id}
                className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5"
              >
                <input
                  type="checkbox"
                  checked={form.templateIds.includes(template.id)}
                  onChange={() => onToggleTemplate(template.id)}
                  className="h-3.5 w-3.5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-gray-700">{template.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-xs text-gray-600">
          Kode kupon (opsional)
          <input
            value={form.couponCode}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                couponCode: event.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
              }))
            }
            placeholder="HEMAT-ABC23"
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 font-mono text-sm uppercase text-gray-800 outline-none transition-colors focus:border-blue-500"
          />
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            disabled={isCreating}
            className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isCreating ? 'Membuat…' : 'Buat & Dapatkan Link'}
          </button>
        </div>
      </div>
    </form>
  );
}
