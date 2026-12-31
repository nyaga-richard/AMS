'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Table from '@/components/common/Table';
import StatusBadge from '@/components/common/StatusBadge';
import Modal from '@/components/common/Modal';
import { paymentsAPI, apartmentsAPI, tenantsAPI } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/utils';

export default function PaymentsPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [tenants, setTenants] = useState<any[]>([]);
  const [apartments, setApartments] = useState<any[]>([]);
  const [form, setForm] = useState<any>({ tenant_id: '', apartment_id: '', amount: '', payment_method: 'mpesa', mpesa_transaction_id: '', mpesa_phone: '', account_reference: '', notes: '' });
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [payRes, tenRes, aptRes] = await Promise.all([
        paymentsAPI.list({ search, method: methodFilter }),
        tenantsAPI.list({ limit: 500 }),
        apartmentsAPI.list({ limit: 500 }),
      ]);
      setPayments(payRes.data.payments);
      setTenants(tenRes.data.tenants);
      setApartments(aptRes.data.apartments);
    } catch (error) { console.error(error); }
    finally { setLoading(false); }
  };

  const handleSave = async () => {
    try {
      const tenant = tenants.find((t: any) => t.id === form.tenant_id);
      const apt = apartments.find((a: any) => a.id === form.apartment_id);
      await paymentsAPI.create({
        tenant_id: form.tenant_id,
        apartment_id: form.apartment_id,
        property_id: apt?.property_id,
        amount: parseFloat(form.amount),
        payment_method: form.payment_method,
        mpesa_transaction_id: form.mpesa_transaction_id || undefined,
        mpesa_phone: form.mpesa_phone || undefined,
        account_reference: form.account_reference || undefined,
        notes: form.notes,
      });
      setShowModal(false);
      setForm({ tenant_id: '', apartment_id: '', amount: '', payment_method: 'mpesa', mpesa_transaction_id: '', mpesa_phone: '', account_reference: '', notes: '' });
      loadData();
    } catch (error: any) { alert(error.response?.data?.error || 'Save failed'); }
  };

  const handleReverse = async (id: string) => {
    const reason = prompt('Enter reason for reversal:');
    if (!reason) return;
    try {
      await paymentsAPI.reverse(id, reason);
      loadData();
    } catch (error: any) { alert(error.response?.data?.error || 'Reversal failed'); }
  };

  const handleTenantSelect = (tenantId: string) => {
    setForm({ ...form, tenant_id: tenantId });
    const tenant = tenants.find((t: any) => t.id === tenantId);
    if (tenant?.apartment_id) {
      setForm((f: any) => ({ ...f, tenant_id: tenantId, apartment_id: tenant.apartment_id }));
    }
  };

  const columns = [
    { key: 'payment_date', header: 'Date', render: (v: string) => formatDateTime(v) },
    { key: 'payment_reference', header: 'Reference', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
    { key: 'mpesa_transaction_id', header: 'M-Pesa Ref', render: (v: string) => v ? <span className="font-mono text-xs bg-green-50 px-2 py-0.5 rounded text-green-700">{v}</span> : '-' },
    { key: 'tenant_name', header: 'Tenant' },
    { key: 'apartment_number', header: 'Apartment', render: (v: string, row: any) => v || '-' },
    { key: 'amount', header: 'Amount', align: 'right' as const, render: (v: any) => <span className="font-semibold text-green-700">{formatCurrency(v)}</span> },
    { key: 'payment_method', header: 'Method', render: (v: string) => <span className="uppercase text-xs font-medium">{v}</span> },
    { key: 'status', header: 'Status', render: (v: string) => <StatusBadge status={v} /> },
    {
      key: 'actions', header: '', render: (_: any, row: any) => (
        <div className="flex gap-1">
          <button onClick={(e) => { e.stopPropagation(); handleReverse(row.id); }} className="btn-danger btn-sm" disabled={row.status === 'reversed'}>Reverse</button>
        </div>
      )
    },
  ];

  return (
    <DashboardLayout title="Payments">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <input type="text" placeholder="Search payments..." className="form-input w-56" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadData()} />
          <select className="form-select" value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)}>
            <option value="">All Methods</option>
            <option value="mpesa">M-Pesa</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="cash">Cash</option>
            <option value="cheque">Cheque</option>
          </select>
          <button onClick={loadData} className="btn-secondary">Filter</button>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary">+ Record Payment</button>
      </div>

      <Table columns={columns} data={payments} loading={loading} emptyMessage="No payments found" />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Record Payment" size="lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="form-label">Tenant *</label>
            <select className="form-select" value={form.tenant_id} onChange={(e) => handleTenantSelect(e.target.value)}>
              <option value="">Select Tenant</option>
              {tenants.filter((t: any) => t.status === 'active').map((t: any) => <option key={t.id} value={t.id}>{t.full_name} ({t.property_code}-{t.apartment_number})</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Apartment</label>
            <select className="form-select" value={form.apartment_id} onChange={(e) => setForm({ ...form, apartment_id: e.target.value })}>
              <option value="">Select Apartment</option>
              {apartments.filter((a: any) => a.occupancy_status === 'occupied').map((a: any) => <option key={a.id} value={a.id}>{a.property_code}-{a.apartment_number}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Amount (KES) *</label>
            <input type="number" className="form-input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="15000" />
          </div>
          <div>
            <label className="form-label">Payment Method *</label>
            <select className="form-select" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
              <option value="mpesa">M-Pesa</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="cheque">Cheque</option>
            </select>
          </div>
          {form.payment_method === 'mpesa' && (
            <>
              <div>
                <label className="form-label">M-Pesa Transaction ID</label>
                <input type="text" className="form-input" value={form.mpesa_transaction_id} onChange={(e) => setForm({ ...form, mpesa_transaction_id: e.target.value })} placeholder="TGH1234567" />
              </div>
              <div>
                <label className="form-label">Payer Phone</label>
                <input type="tel" className="form-input" value={form.mpesa_phone} onChange={(e) => setForm({ ...form, mpesa_phone: e.target.value })} placeholder="2547XXXXXXXX" />
              </div>
              <div>
                <label className="form-label">Account Reference</label>
                <input type="text" className="form-input" value={form.account_reference} onChange={(e) => setForm({ ...form, account_reference: e.target.value })} placeholder="GV-A01" />
              </div>
            </>
          )}
          <div className="md:col-span-2">
            <label className="form-label">Notes</label>
            <textarea className="form-input" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
          <button onClick={handleSave} className="btn-success">Record Payment</button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
