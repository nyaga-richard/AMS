'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Table from '@/components/common/Table';
import StatusBadge from '@/components/common/StatusBadge';
import Modal from '@/components/common/Modal';
import { apartmentsAPI, propertiesAPI } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

export default function ApartmentsPage() {
  const [apartments, setApartments] = useState<any[]>([]);
  const [properties, setProperties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [form, setForm] = useState<any>({ property_id: '', block: '', floor: '', apartment_number: '', payment_reference: '', apartment_type: 'one_bedroom', monthly_rent: 0, security_deposit: 0, service_charge: 0, garbage_charge: 0, water_charge: 0 });
  const [filterProperty, setFilterProperty] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [aptRes, propRes] = await Promise.all([
        apartmentsAPI.list({ propertyId: filterProperty, status: filterStatus }),
        propertiesAPI.list({ limit: 200 }),
      ]);
      setApartments(aptRes.data.apartments);
      setProperties(propRes.data.properties);
    } catch (error) { console.error(error); }
    finally { setLoading(false); }
  };

  const handleSave = async () => {
    try {
      if (editItem) await apartmentsAPI.update(editItem.id, form);
      else await apartmentsAPI.create(form);
      setShowModal(false); setEditItem(null); loadData();
    } catch (error: any) { alert(error.response?.data?.error || 'Save failed'); }
  };

  const handleEdit = (item: any) => {
    setEditItem(item);
    setForm({ property_id: item.property_id, block: item.block, floor: item.floor, apartment_number: item.apartment_number, payment_reference: item.payment_reference, apartment_type: item.apartment_type, monthly_rent: item.monthly_rent, security_deposit: item.security_deposit, service_charge: item.service_charge, garbage_charge: item.garbage_charge, water_charge: item.water_charge });
    setShowModal(true);
  };

  const columns = [
    { key: 'property_code', header: 'Property', render: (v: string, row: any) => <span className="font-mono text-xs">{v}</span> },
    { key: 'block', header: 'Block' },
    { key: 'apartment_number', header: 'Apt #', render: (v: string) => <span className="font-semibold">{v}</span> },
    { key: 'payment_reference', header: 'Payment Ref', render: (v: string) => <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{v}</span> },
    { key: 'apartment_type', header: 'Type', render: (v: string) => v?.replace(/_/g, ' ') || '-' },
    { key: 'monthly_rent', header: 'Rent', align: 'right' as const, render: (v: any) => formatCurrency(v) },
    { key: 'tenant_name', header: 'Tenant', render: (v: string) => v || <span className="text-gray-400">Vacant</span> },
    { key: 'occupancy_status', header: 'Status', render: (v: string) => <StatusBadge status={v} /> },
    {
      key: 'actions', header: '', render: (_: any, row: any) => (
        <button onClick={(e) => { e.stopPropagation(); handleEdit(row); }} className="btn-secondary btn-sm">Edit</button>
      )
    },
  ];

  return (
    <DashboardLayout title="Apartments">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <select className="form-select" value={filterProperty} onChange={(e) => { setFilterProperty(e.target.value); }}>
            <option value="">All Properties</option>
            {properties.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="form-select" value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); }}>
            <option value="">All Statuses</option>
            <option value="occupied">Occupied</option>
            <option value="vacant">Vacant</option>
            <option value="reserved">Reserved</option>
            <option value="under_maintenance">Maintenance</option>
          </select>
          <button onClick={loadData} className="btn-secondary">Filter</button>
        </div>
        <button onClick={() => { setEditItem(null); setForm({ property_id: filterProperty, block: '', floor: '', apartment_number: '', payment_reference: '', apartment_type: 'one_bedroom', monthly_rent: 0, security_deposit: 0, service_charge: 0, garbage_charge: 0, water_charge: 0 }); setShowModal(true); }} className="btn-primary">
          + Add Apartment
        </button>
      </div>

      <Table columns={columns} data={apartments} loading={loading} emptyMessage="No apartments found" />

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'Edit Apartment' : 'Add Apartment'} size="lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="form-label">Property *</label>
            <select className="form-select" value={form.property_id} onChange={(e) => setForm({ ...form, property_id: e.target.value })}>
              <option value="">Select Property</option>
              {properties.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">Apartment Number *</label>
            <input type="text" className="form-input" value={form.apartment_number} onChange={(e) => setForm({ ...form, apartment_number: e.target.value })} placeholder="e.g., A01" />
          </div>
          <div>
            <label className="form-label">Block</label>
            <input type="text" className="form-input" value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value })} placeholder="e.g., A" />
          </div>
          <div>
            <label className="form-label">Payment Reference *</label>
            <input type="text" className="form-input" value={form.payment_reference} onChange={(e) => setForm({ ...form, payment_reference: e.target.value })} placeholder="e.g., GV-A01" />
          </div>
          <div>
            <label className="form-label">Type</label>
            <select className="form-select" value={form.apartment_type} onChange={(e) => setForm({ ...form, apartment_type: e.target.value })}>
              <option value="bedsitter">Bedsitter</option>
              <option value="single">Single Room</option>
              <option value="studio">Studio</option>
              <option value="one_bedroom">1 Bedroom</option>
              <option value="two_bedroom">2 Bedroom</option>
              <option value="three_bedroom">3 Bedroom</option>
            </select>
          </div>
          <div>
            <label className="form-label">Monthly Rent (KES)</label>
            <input type="number" className="form-input" value={form.monthly_rent} onChange={(e) => setForm({ ...form, monthly_rent: parseFloat(e.target.value) || 0 })} />
          </div>
          <div>
            <label className="form-label">Security Deposit</label>
            <input type="number" className="form-input" value={form.security_deposit} onChange={(e) => setForm({ ...form, security_deposit: parseFloat(e.target.value) || 0 })} />
          </div>
          <div>
            <label className="form-label">Service Charge</label>
            <input type="number" className="form-input" value={form.service_charge} onChange={(e) => setForm({ ...form, service_charge: parseFloat(e.target.value) || 0 })} />
          </div>
          <div>
            <label className="form-label">Garbage Charge</label>
            <input type="number" className="form-input" value={form.garbage_charge} onChange={(e) => setForm({ ...form, garbage_charge: parseFloat(e.target.value) || 0 })} />
          </div>
          <div>
            <label className="form-label">Water Charge</label>
            <input type="number" className="form-input" value={form.water_charge} onChange={(e) => setForm({ ...form, water_charge: parseFloat(e.target.value) || 0 })} />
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
