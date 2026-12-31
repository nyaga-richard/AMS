'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Table from '@/components/common/Table';
import StatusBadge from '@/components/common/StatusBadge';
import { invoicesAPI } from '@/lib/api';
import { formatCurrency, formatDate, getCurrentMonth, getCurrentYear } from '@/lib/utils';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [filterMonth, setFilterMonth] = useState(getCurrentMonth());
  const [filterYear, setFilterYear] = useState(getCurrentYear());
  const [filterStatus, setFilterStatus] = useState('');

  useEffect(() => { loadData(); }, [filterMonth, filterYear, filterStatus]);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await invoicesAPI.list({ month: filterMonth, year: filterYear, status: filterStatus });
      setInvoices(res.data.invoices);
    } catch (error) { console.error(error); }
    finally { setLoading(false); }
  };

  const handleGenerate = async () => {
    if (!confirm(`Generate invoices for month ${filterMonth}, year ${filterYear}?`)) return;
    try {
      setGenerating(true);
      const res = await invoicesAPI.generateMonthly({ month: filterMonth, year: filterYear });
      alert(`Created: ${res.data.created}, Skipped: ${res.data.skipped}, Errors: ${res.data.errors?.length || 0}`);
      loadData();
    } catch (error: any) { alert(error.response?.data?.error || 'Generation failed'); }
    finally { setGenerating(false); }
  };

  const columns = [
    { key: 'invoice_number', header: 'Invoice #', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
    { key: 'tenant_name', header: 'Tenant' },
    { key: 'apartment_number', header: 'Apartment', render: (v: string, row: any) => `${row.property_code}-${v}` },
    { key: 'billing_month', header: 'Month', render: (v: number, row: any) => `${['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][v]} ${row.billing_year}` },
    { key: 'total_amount', header: 'Total', align: 'right' as const, render: (v: any) => formatCurrency(v) },
    { key: 'amount_paid', header: 'Paid', align: 'right' as const, render: (v: any) => <span className="text-green-600">{formatCurrency(v)}</span> },
    { key: 'outstanding_balance', header: 'Balance', align: 'right' as const, render: (v: any) => <span className={parseFloat(v) > 0 ? 'text-red-600 font-medium' : 'text-green-600'}>{formatCurrency(v)}</span> },
    { key: 'status', header: 'Status', render: (v: string) => <StatusBadge status={v} /> },
    { key: 'due_date', header: 'Due Date', render: (v: string) => formatDate(v) },
  ];

  return (
    <DashboardLayout title="Rent Invoices">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <select className="form-select" value={filterMonth} onChange={(e) => setFilterMonth(parseInt(e.target.value))}>
            {['','January','February','March','April','May','June','July','August','September','October','November','December'].map((m, i) => i > 0 && <option key={i} value={i}>{m}</option>)}
          </select>
          <select className="form-select" value={filterYear} onChange={(e) => setFilterYear(parseInt(e.target.value))}>
            {[2024, 2025, 2026, 2027, 2028].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <select className="form-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="unpaid">Unpaid</option>
            <option value="overdue">Overdue</option>
          </select>
        </div>
        <div className="flex gap-3">
          <button onClick={handleGenerate} disabled={generating} className="btn-primary">
            {generating ? 'Generating...' : 'Generate Monthly Invoices'}
          </button>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-4 gap-4">
        <div className="stat-card border-green-200 bg-green-50">
          <p className="text-sm text-gray-600">Total Invoiced</p>
          <p className="text-xl font-bold">{formatCurrency(invoices.reduce((s, i) => s + parseFloat(i.total_amount), 0))}</p>
        </div>
        <div className="stat-card border-blue-200 bg-blue-50">
          <p className="text-sm text-gray-600">Total Collected</p>
          <p className="text-xl font-bold text-green-700">{formatCurrency(invoices.reduce((s, i) => s + parseFloat(i.amount_paid), 0))}</p>
        </div>
        <div className="stat-card border-red-200 bg-red-50">
          <p className="text-sm text-gray-600">Outstanding</p>
          <p className="text-xl font-bold text-red-700">{formatCurrency(invoices.reduce((s, i) => s + parseFloat(i.outstanding_balance), 0))}</p>
        </div>
        <div className="stat-card border-purple-200 bg-purple-50">
          <p className="text-sm text-gray-600">Invoices</p>
          <p className="text-xl font-bold">{invoices.length}</p>
        </div>
      </div>

      <Table columns={columns} data={invoices} loading={loading} emptyMessage="No invoices found" />
    </DashboardLayout>
  );
}
