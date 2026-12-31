'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Table from '@/components/common/Table';
import StatusBadge from '@/components/common/StatusBadge';
import Modal from '@/components/common/Modal';
import { mpesaAPI, tenantsAPI } from '@/lib/api';
import { formatCurrency, formatDateTime, maskPhone } from '@/lib/utils';

export default function MpesaPage() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [unallocated, setUnallocated] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'transactions' | 'unallocated'>('transactions');
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [selectedUnallocated, setSelectedUnallocated] = useState<any>(null);
  const [allocateTenantId, setAllocateTenantId] = useState('');
  const [tenants, setTenants] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [txnRes, unallocRes, tenRes] = await Promise.all([
        mpesaAPI.getTransactions({ search }),
        mpesaAPI.getUnallocated(),
        tenantsAPI.list({ limit: 500 }),
      ]);
      setTransactions(txnRes.data.transactions);
      setUnallocated(unallocRes.data.payments);
      setTenants(tenRes.data.tenants);
    } catch (error) { console.error(error); }
    finally { setLoading(false); }
  };

  const handleAllocate = async () => {
    if (!selectedUnallocated || !allocateTenantId) return;
    try {
      await mpesaAPI.allocateUnallocated(selectedUnallocated.id, allocateTenantId);
      setShowAllocateModal(false);
      setSelectedUnallocated(null);
      setAllocateTenantId('');
      loadData();
    } catch (error: any) { alert(error.response?.data?.error || 'Allocation failed'); }
  };

  const txnColumns = [
    { key: 'trans_time', header: 'Date', render: (v: string) => formatDateTime(v) },
    { key: 'trans_id', header: 'M-Pesa Ref', render: (v: string) => <span className="font-mono text-xs bg-green-50 px-2 py-0.5 rounded text-green-700">{v}</span> },
    { key: 'bill_ref_number', header: 'Account Ref', render: (v: string) => <span className="font-mono text-xs">{v || '-'}</span> },
    { key: 'msisdn', header: 'Phone', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
    { key: 'trans_amount', header: 'Amount', align: 'right' as const, render: (v: any) => <span className="font-semibold">{formatCurrency(v)}</span> },
    { key: 'tenant_name', header: 'Tenant', render: (v: string) => v || <span className="text-gray-400">Unknown</span> },
    { key: 'apartment_number', header: 'Apartment', render: (v: string) => v || '-' },
    { key: 'property_name', header: 'Property', render: (v: string) => v || '-' },
    { key: 'allocation_status', header: 'Status', render: (v: string) => <StatusBadge status={v} /> },
  ];

  const unallocColumns = [
    { key: 'trans_id', header: 'M-Pesa Ref', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
    { key: 'amount', header: 'Amount', align: 'right' as const, render: (v: any) => <span className="font-semibold text-amber-700">{formatCurrency(v)}</span> },
    { key: 'account_reference', header: 'Account Ref', render: (v: string) => <span className="font-mono text-xs">{v || '-'}</span> },
    { key: 'msisdn', header: 'Phone', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
    { key: 'reason', header: 'Reason' },
    {
      key: 'actions', header: '', render: (_: any, row: any) => (
        <button onClick={(e) => { e.stopPropagation(); setSelectedUnallocated(row); setShowAllocateModal(true); }} className="btn-primary btn-sm">Allocate</button>
      )
    },
  ];

  return (
    <DashboardLayout title="M-Pesa Transactions">
      <div className="flex items-center gap-4 mb-6">
        <div className="flex bg-gray-100 rounded-lg p-1">
          <button onClick={() => setActiveTab('transactions')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'transactions' ? 'bg-white shadow text-navy-800' : 'text-gray-600'}`}>
            Transactions
          </button>
          <button onClick={() => setActiveTab('unallocated')} className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'unallocated' ? 'bg-white shadow text-navy-800' : 'text-gray-600'}`}>
            Unallocated ({unallocated.length})
          </button>
        </div>
        <input type="text" placeholder="Search..." className="form-input w-56" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadData()} />
        <button onClick={loadData} className="btn-secondary">Refresh</button>
      </div>

      {activeTab === 'transactions' ? (
        <Table columns={txnColumns} data={transactions} loading={loading} emptyMessage="No M-Pesa transactions found" />
      ) : (
        <Table columns={unallocColumns} data={unallocated} loading={loading} emptyMessage="No unallocated payments" />
      )}

      <Modal isOpen={showAllocateModal} onClose={() => setShowAllocateModal(false)} title="Allocate Payment">
        {selectedUnallocated && (
          <div className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <p className="text-sm text-amber-800">Amount: <strong>{formatCurrency(selectedUnallocated.amount)}</strong></p>
              <p className="text-sm text-amber-800">Ref: <strong>{selectedUnallocated.trans_id}</strong></p>
              <p className="text-sm text-amber-800">Account: <strong>{selectedUnallocated.account_reference || 'N/A'}</strong></p>
            </div>
            <div>
              <label className="form-label">Allocate to Tenant *</label>
              <select className="form-select" value={allocateTenantId} onChange={(e) => setAllocateTenantId(e.target.value)}>
                <option value="">Select Tenant</option>
                {tenants.filter((t: any) => t.status === 'active').map((t: any) => <option key={t.id} value={t.id}>{t.full_name} ({t.property_code}-{t.apartment_number})</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowAllocateModal(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleAllocate} className="btn-primary">Allocate</button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
