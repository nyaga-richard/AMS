'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Table from '@/components/common/Table';
import StatusBadge from '@/components/common/StatusBadge';
import Modal from '@/components/common/Modal';
import { tenantsAPI, apartmentsAPI } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

export default function TenantsPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [apartments, setApartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [form, setForm] = useState<any>({ full_name: '', phone: '', national_id: '', email: '', occupation: '', apartment_id: '', emergency_contact_name: '', emergency_contact_phone: '' });
  const [search, setSearch] = useState('');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [tenRes, aptRes] = await Promise.all([
        tenantsAPI.list({ search }),
        apartmentsAPI.list({ status: 'vacant', limit: 200 }),
      ]);
      setTenants(tenRes.data.tenants);
      setApartments(aptRes.data.apartments);
    } catch (error) { console.error(error); }
    finally { setLoading(false); }
  };

  const handleSave = async () => {
    try {
      if (editItem) await tenantsAPI.update(editItem.id, form);
      else await tenantsAPI.create(form);
      setShowModal(false); setEditItem(null); loadData();
    } catch (error: any) { alert(error.response?.data?.error || 'Save failed'); }
  };

  const handleEdit = (item: any) => {
    setEditItem(item);
    setForm({ full_name: item.full_name, phone: item.phone, national_id: item.national_id, email: item.email, occupation: item.occupation, apartment_id: item.apartment_id || '', emergency_contact_name: item.emergency_contact_name || '', emergency_contact_phone: item.emergency_contact_phone || '' });
    setShowModal(true);
  };

  const columns = [
    { key: 'full_name', header: 'Name', render: (v: string) => <span className="font-medium">{v}</span> },
    { key: 'phone', header: 'Phone', render: (v: string) => <span className="font-mono text-sm">{v}</span> },
    { key: 'national_id', header: 'ID/Passport', render: (v: string) => v || '-' },
    { key: 'apartment_number', header: 'Apartment', render: (v: string, row: any) => v ? <span>{row.property_code}-{v}</span> : <span className="text-gray-400">None</span> },
    { key: 'property_name', header: 'Property' },
    { key: 'total_outstanding', header: 'Outstanding', align: 'right' as const, render: (v: any) => <span className={parseFloat(v) > 0 ? 'text-red-600 font-medium' : 'text-green-600'}>{formatCurrency(v)}</span> },
    { key: 'status', header: 'Status', render: (v: string) => <StatusBadge status={v} /> },
    {
      key: 'actions', header: '', render: (_: any, row: any) => (
        <button onClick={(e) => { e.stopPropagation(); handleEdit(row); }} className="btn-secondary btn-sm">Edit</button>
      )
    },
  ];

  return (
    <DashboardLayout title="Tenants">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <input type="text" placeholder="Search tenants..." className="form-input w-64" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadData()} />
          <button onClick={loadData} className="btn-secondary">Search</button>
        </div>
        <button onClick={() => { setEditItem(null); setForm({ full_name: '', phone: '', national_id: '', email: '', occupation: '', apartment_id: '', emergency_contact_name: '', emergency_contact_phone: '' }); setShowModal(true); }} className="btn-primary">
          + Add Tenant
        </button>
      </div>

      <Table columns={columns} data={tenants} loading={loading} emptyMessage="No tenants found" />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'Edit Tenant' : 'Add Tenant'} size="lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="form-label">Full Name *</label>
            <input type="text" className="form-input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Phone Number *</label>
            <input type="tel" className="form-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="07XXXXXXXX" />
          </div>
          <div>
            <label className="form-label">National ID</label>
            <input type="text" className="form-input" value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Email</label>
            <input type="email" className="form-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Apartment</label>
            <select className="form-select" value={form.apartment_id} onChange={(e) => setForm({ ...form, apartment_id: e.target.value })}>
              <option value="">None</option>
              {apartments.map((a: any) => <option key={a.id} value={a.id}>{a.property_code}-{a.apartment_number} ({a.payment_reference})</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Occupation</label>
            <input type="text" className="form-input" value={form.occupation} onChange={(e) => setForm({ ...form, occupation: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Emergency Contact Name</label>
            <input type="text" className="form-input" value={form.emergency_contact_name} onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Emergency Contact Phone</label>
            <input type="tel" className="form-input" value={form.emergency_contact_phone} onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })} />
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
          <button onClick={handleSave} className="btn-primary">{editItem ? 'Update' : 'Create'}</button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
