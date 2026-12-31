'use client';
import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Table from '@/components/common/Table';
import StatusBadge from '@/components/common/StatusBadge';
import Modal from '@/components/common/Modal';
import { expensesAPI, propertiesAPI } from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [properties, setProperties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<any>({ property_id: '', category_id: '', expense_date: new Date().toISOString().split('T')[0], supplier: '', description: '', amount: '', payment_method: 'mpesa', payment_reference: '' });

  useEffect(() => { loadData(); }, []);
  const loadData = async () => {
    try { setLoading(true);
      const [eRes, cRes, pRes] = await Promise.all([expensesAPI.list(), expensesAPI.getCategories(), propertiesAPI.list({ limit: 200 })]);
      setExpenses(eRes.data.expenses); setCategories(cRes.data); setProperties(pRes.data.properties);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const handleSave = async () => {
    try { await expensesAPI.create(form); setShowModal(false); loadData(); }
    catch (e: any) { alert(e.response?.data?.error || 'Failed'); }
  };
  const handleApprove = async (id: string) => {
    try { await expensesAPI.approve(id); loadData(); } catch (e) { alert('Failed'); }
  };

  const columns = [
    { key: 'expense_date', header: 'Date', render: (v: string) => formatDate(v) },
    { key: 'expense_number', header: 'Ref', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
    { key: 'property_name', header: 'Property' },
    { key: 'category_name', header: 'Category' },
    { key: 'supplier', header: 'Supplier', render: (v: string) => v || '-' },
    { key: 'description', header: 'Description', render: (v: string) => <span className="max-w-xs truncate block">{v}</span> },
    { key: 'amount', header: 'Amount', align: 'right' as const, render: (v: any) => <span className="font-semibold text-red-700">{formatCurrency(v)}</span> },
    { key: 'approval_status', header: 'Status', render: (v: string) => <StatusBadge status={v} /> },
    { key: 'actions', header: '', render: (_: any, row: any) => row.approval_status === 'pending' ? <button onClick={(e) => { e.stopPropagation(); handleApprove(row.id); }} className="btn-success btn-sm">Approve</button> : null },
  ];

  return (
    <DashboardLayout title="Expenses">
      <div className="flex justify-between items-center mb-6">
        <div className="text-sm text-gray-500">Total: <span className="font-bold text-red-700">{formatCurrency(expenses.reduce((s, e) => s + parseFloat(e.amount), 0))}</span></div>
        <button onClick={() => setShowModal(true)} className="btn-primary">+ Add Expense</button>
      </div>
      <Table columns={columns} data={expenses} loading={loading} />
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Expense" size="lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="form-label">Property *</label>
            <select className="form-select" value={form.property_id} onChange={(e) => setForm({...form, property_id: e.target.value})}>
              <option value="">Select</option>
              {properties.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select></div>
          <div><label className="form-label">Category *</label>
            <select className="form-select" value={form.category_id} onChange={(e) => setForm({...form, category_id: parseInt(e.target.value)})}>
              <option value="">Select</option>
              {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label className="form-label">Date</label><input type="date" className="form-input" value={form.expense_date} onChange={(e) => setForm({...form, expense_date: e.target.value})} /></div>
          <div><label className="form-label">Amount (KES) *</label><input type="number" className="form-input" value={form.amount} onChange={(e) => setForm({...form, amount: e.target.value})} /></div>
          <div><label className="form-label">Supplier</label><input type="text" className="form-input" value={form.supplier} onChange={(e) => setForm({...form, supplier: e.target.value})} /></div>
          <div><label className="form-label">Payment Method</label>
            <select className="form-select" value={form.payment_method} onChange={(e) => setForm({...form, payment_method: e.target.value})}>
              <option value="mpesa">M-Pesa</option><option value="bank_transfer">Bank Transfer</option><option value="cash">Cash</option>
            </select></div>
          <div className="md:col-span-2"><label className="form-label">Description *</label><textarea className="form-input" rows={2} value={form.description} onChange={(e) => setForm({...form, description: e.target.value})} /></div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
          <button onClick={handleSave} className="btn-primary">Save</button>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
