'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Table from '@/components/common/Table';
import StatusBadge from '@/components/common/StatusBadge';
import Modal from '@/components/common/Modal';
import { propertiesAPI, landlordsAPI } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

export default function PropertiesPage() {
  const [properties, setProperties] = useState<any[]>([]);
  const [landlords, setLandlords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [form, setForm] = useState<any>({ name: '', code: '', landlord_id: '', location: '', address: '', total_apartments: 0, status: 'active' });
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [propsRes, lordsRes] = await Promise.all([
        propertiesAPI.list({ search }),
        landlordsAPI.list(),
      ]);
      setProperties(propsRes.data.properties);
      setLandlords(lordsRes.data.landlords);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      if (editItem) {
        await propertiesAPI.update(editItem.id, form);
      } else {
        await propertiesAPI.create(form);
      }
      setShowModal(false);
      setEditItem(null);
      setForm({ name: '', code: '', landlord_id: '', location: '', address: '', total_apartments: 0, status: 'active' });
      loadData();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Save failed');
    }
  };

  const handleEdit = (item: any) => {
    setEditItem(item);
    setForm({ name: item.name, code: item.code, landlord_id: item.landlord_id, location: item.location, address: item.address, total_apartments: item.total_apartments, status: item.status });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this property?')) {
      await propertiesAPI.delete(id);
      loadData();
    }
  };

  const columns = [
    { key: 'code', header: 'Code', render: (v: string) => <span className="font-mono font-medium">{v}</span> },
    { key: 'name', header: 'Property Name' },
    { key: 'landlord_name', header: 'Landlord', render: (v: string) => v || '-' },
    { key: 'location', header: 'Location' },
    { key: 'apartment_count', header: 'Apartments', align: 'right' as const, render: (v: number) => v || 0 },
    { key: 'occupied_count', header: 'Occupied', align: 'right' as const, render: (v: number) => v || 0 },
    { key: 'status', header: 'Status', render: (v: string) => <StatusBadge status={v} /> },
    {
      key: 'actions', header: 'Actions', render: (_: any, row: any) => (
        <div className="flex gap-2">
          <button onClick={(e) => { e.stopPropagation(); handleEdit(row); }} className="btn-secondary btn-sm">Edit</button>
          <button onClick={(e) => { e.stopPropagation(); handleDelete(row.id); }} className="btn-danger btn-sm">Delete</button>
        </div>
      )
    },
  ];

  return (
    <DashboardLayout title="Properties">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <input type="text" placeholder="Search properties..." className="form-input w-64" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadData()} />
          <button onClick={loadData} className="btn-secondary">Search</button>
        </div>
        <button onClick={() => { setEditItem(null); setForm({ name: '', code: '', landlord_id: '', location: '', address: '', total_apartments: 0, status: 'active' }); setShowModal(true); }} className="btn-primary">
          + Add Property
        </button>
      </div>

      <Table columns={columns} data={properties} loading={loading} emptyMessage="No properties found" />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'Edit Property' : 'Add Property'} size="lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="form-label">Property Name *</label>
            <input type="text" className="form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Property Code *</label>
            <input type="text" className="form-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g., GV" />
          </div>
          <div>
            <label className="form-label">Landlord</label>
            <select className="form-select" value={form.landlord_id} onChange={(e) => setForm({ ...form, landlord_id: e.target.value })}>
              <option value="">Select Landlord</option>
              {landlords.map((l: any) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Location</label>
            <input type="text" className="form-input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Address</label>
            <input type="text" className="form-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label className="form-label">Total Apartments</label>
            <input type="number" className="form-input" value={form.total_apartments} onChange={(e) => setForm({ ...form, total_apartments: parseInt(e.target.value) || 0 })} />
          </div>
          <div>
            <label className="form-label">Status</label>
            <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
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
