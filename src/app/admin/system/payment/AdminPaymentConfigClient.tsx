'use client';

import { CreditCard } from 'lucide-react';
import { AdminAuthGuard } from '../../components/AdminAuthGuard';
import { AdminHeader } from '../../components/components/AdminHeader';
import PaymentConfigPanel from '../../desktop/panels/PaymentConfigPanel';

export function AdminPaymentConfigClient() {
  return (
    <AdminAuthGuard>
      <AdminHeader
        title="Pembayaran"
        titleIcon={<CreditCard className="h-5 w-5" aria-hidden />}
        titleAccent="bg-emerald-100 text-emerald-700"
      />
      <div className="flex min-h-0 flex-1 flex-col">
        <PaymentConfigPanel />
      </div>
    </AdminAuthGuard>
  );
}
