'use client';
import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Table from '@/components/common/Table';
import StatusBadge from '@/components/common/StatusBadge';
import Modal from '@/components/common/Modal';
import { landlordsAPI } from '@/lib/api';

export default function LandlordsPage() {
  const [landlords, setLandlords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [form, setForm] = useState<any>({ name: '', email: '', phone: '', national_id: '', kra_pin: '', address: '', bank_name: '', bank_account: '', management_fee_type: 'percentage', management_fee_value: '' });

  useEffect(() => { loadData(); }, []);
  const loadData = async () => {
    try { setLoading(true); const res = await landlordsAPI.list(); setLandlords(res.data.landlords); } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const handleSave = async () => {
    try { if (editItem) await landlordsAPI.update(editItem.id, form); else await landlordsAPI.create(form); setShowModal(false); setEditItem(null); loadData(); }
    catch (e: any) { alert(e.response?.data?.error || 'Failed'); }
  };
  const handleEdit = (item: any) => { setEditItem(item); setForm({ name: item.name, email: item.email, phone: item.phone, national_id: item.national_id, kra_pin: item.kra_pin, address: item.address, bank_name: item.bank_name, bank_account: item.bank_account, management_fee_type: item.management_fee_type, management_fee_value: item.management_fee_value }); setShowModal(true); };
  const handleDelete = async (id: string) => { if (confirm('Delete?')) { await landlordsAPI.delete(id); loadData(); } };

  const columns = [
    { key: 'name', header: 'Name', render: (v: string) => <span className="font-medium">{v}</span> },
    { key: 'email', header: 'Email', render: (v: string) => v || '-' },
    { key: 'phone', header: 'Phone', render: (v: string) => <span className="font-mono text-sm">{v}</span> },
    { key: 'national_id', header: 'ID', render: (v: string) => v || '-' },
    { key: 'management_fee_type', header: 'Fee Type', render: (v: string) => v === 'percentage' ? 'Percentage' : 'Fixed' },
    { key: 'management_fee_value', header: 'Fee Value', render: (v: any) => v ? `${v}%` : '-' },
    { key: 'status', header: 'Status', render: (v: string) => <StatusBadge status={v} /> },
    { key: 'actions', header: '', render: (_: any, row: any) => (<div className="flex gap-2"><button onClick={(e) => { e.stopPropagation(); handleEdit(row); }} className="btn-secondary btn-sm">Edit</button><button onClick={(e) => { e.stopPropagation(); handleDelete(row.id); }} className="btn-danger btn-sm">Delete</button></div>) },
  ];

  return (
    <DashboardLayout title="Landlords">
      <div className="flex justify-end mb-6"><button onClick={() => { setEditItem(null); setForm({ name: '', email: '', phone: '', national_id: '', kra_pin: '', address: '', bank_name: '', bank_account: '', management_fee_type: 'percentage', management_fee_value: '' }); setShowModal(true); }} className="btn-primary">+ Add Landlord</button></div>
      <Table columns={columns} data={landlords} loading={loading} />
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editItem ? 'Edit Landlord' : 'Add Landlord'} size="lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="form-label">Name *</label><input type="text" className="form-input" value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} /></div>
          <div><label className="form-label">Email</label><input type="email" className="form-input" value={form.email} onChange={(e) => setForm({...form, email: e.target.value})} /></div>
          <div><label className="form-label">Phone</label><input type="tel" className="form-input" value={form.phone} onChange={(e) => setForm({...form, phone: e.target.value})} /></div>
          <div><label className="form-label">National ID</label><input type="text" className="form-input" value={form.national_id} onChange={(e) => setForm({...form, national_id: e.target.value})} /></div>
          <div><label className="form-label">KRA PIN</label><input type="text" className="form-input" value={form.kra_pin} onChange={(e) => setForm({...form, kra_pin: e.target.value})} /></div>
          <div><label className="form-label">Address</label><input type="text" className="form-input" value={form.address} onChange={(e) => setForm({...form, address: e.target.value})} /></div>
          <div><label className="form-label">Bank Name</label><input type="text" className="form-input" value={form.bank_name} onChange={(e) => setForm({...form, bank_name: e.target.value})} /></div>
          <div><label className="form-label">Bank Account</label><input type="text" className="form-input" value={form.bank_account} onChange={(e) => setForm({...form, bank_account: e.target.value})} /></div>
          <div><label className="form-label">Fee Type</label>
            <select className="form-select" value={form.management_fee_type} onChange={(e) => setForm({...form, management_fee_type: e.target.value})}>
              <option value="percentage">Percentage</option><option value="fixed">Fixed Amount</option>
            </select></div>
          <div><label className="form-label">Fee Value (%)</label><input type="number" className="form-input" value={form.management_fee_value} onChange={(e) => setForm({...form, management_fee_value: e.target.value})} /></div>
        </div>
        <div className="mt-6 flex justify-end gap-3"><button onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button><button onClick={handleSave} className="btn-primary">{editItem ? 'Update' : 'Create'}</button></div>
      </Modal>
    </DashboardLayout>
  );
}
