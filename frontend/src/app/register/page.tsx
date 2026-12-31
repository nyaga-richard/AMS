'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { dashboardAPI } from '@/lib/api';
import { formatCurrency, getCurrentMonth, getCurrentYear, getStatusColor } from '@/lib/utils';

export default function PaymentRegisterPage() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(getCurrentMonth());
  const [year, setYear] = useState(getCurrentYear());

  useEffect(() => { loadData(); }, [month, year]);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await dashboardAPI.getPaymentRegister({ month, year });
      setData(res.data);
    } catch (error) { console.error(error); }
    finally { setLoading(false); }
  };

  const statusBg = (status: string) => {
    switch (status) {
      case 'paid': return 'bg-green-100 text-green-800';
      case 'partial': return 'bg-amber-100 text-amber-800';
      case 'unpaid': case 'overdue': return 'bg-red-100 text-red-800';
      case 'vacant': return 'bg-gray-100 text-gray-500';
      default: return 'bg-gray-50 text-gray-400';
    }
  };

  return (
    <DashboardLayout title="Payment Register">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <select className="form-select" value={month} onChange={(e) => setMonth(parseInt(e.target.value))}>
            {['','January','February','March','April','May','June','July','August','September','October','November','December'].map((m, i) => i > 0 && <option key={i} value={i}>{m}</option>)}
          </select>
          <select className="form-select" value={year} onChange={(e) => setYear(parseInt(e.target.value))}>
            {[2024, 2025, 2026, 2027, 2028].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="flex gap-3">
          <a href={`/api/reports/export/excel/rent-collection?month=${month}&year=${year}`} className="btn-success" target="_blank">📊 Export Excel</a>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="stat-card border-green-200 bg-green-50">
          <p className="text-sm text-gray-600">Paid</p>
          <p className="text-2xl font-bold text-green-700">{data.filter(d => d.payment_status === 'paid').length}</p>
        </div>
        <div className="stat-card border-amber-200 bg-amber-50">
          <p className="text-sm text-gray-600">Partial</p>
          <p className="text-2xl font-bold text-amber-700">{data.filter(d => d.payment_status === 'partial').length}</p>
        </div>
        <div className="stat-card border-red-200 bg-red-50">
          <p className="text-sm text-gray-600">Unpaid</p>
          <p className="text-2xl font-bold text-red-700">{data.filter(d => ['unpaid', 'overdue'].includes(d.payment_status)).length}</p>
        </div>
        <div className="stat-card border-gray-200 bg-gray-50">
          <p className="text-sm text-gray-600">Vacant</p>
          <p className="text-2xl font-bold text-gray-600">{data.filter(d => d.payment_status === 'vacant' || d.occupancy_status === 'vacant').length}</p>
        </div>
      </div>

      {/* Register Table */}
      <div className="table-container overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-navy-800 text-white">
            <tr>
              <th className="px-3 py-3 text-left text-xs font-medium uppercase">Property</th>
              <th className="px-3 py-3 text-left text-xs font-medium uppercase">Block</th>
              <th className="px-3 py-3 text-left text-xs font-medium uppercase">Apartment</th>
              <th className="px-3 py-3 text-left text-xs font-medium uppercase">Ref</th>
              <th className="px-3 py-3 text-left text-xs font-medium uppercase">Tenant</th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase">Rent</th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase">Invoiced</th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase">Paid</th>
              <th className="px-3 py-3 text-right text-xs font-medium uppercase">Balance</th>
              <th className="px-3 py-3 text-center text-xs font-medium uppercase">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white">
            {loading ? (
              <tr><td colSpan={10} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={10} className="px-4 py-8 text-center text-gray-500">No data for this period</td></tr>
            ) : (
              data.map((row, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  <td className="px-3 py-2 text-sm">{row.property_name}</td>
                  <td className="px-3 py-2 text-sm">{row.block || '-'}</td>
                  <td className="px-3 py-2 text-sm font-semibold">{row.apartment_number}</td>
                  <td className="px-3 py-2 text-sm font-mono text-xs">{row.payment_reference}</td>
                  <td className="px-3 py-2 text-sm">{row.tenant_name || <span className="text-gray-400 italic">Vacant</span>}</td>
                  <td className="px-3 py-2 text-sm text-right">{formatCurrency(row.monthly_rent)}</td>
                  <td className="px-3 py-2 text-sm text-right">{row.invoiced > 0 ? formatCurrency(row.invoiced) : '-'}</td>
                  <td className="px-3 py-2 text-sm text-right text-green-700">{row.paid > 0 ? formatCurrency(row.paid) : '-'}</td>
                  <td className="px-3 py-2 text-sm text-right font-medium">{row.balance > 0 ? <span className="text-red-600">{formatCurrency(row.balance)}</span> : <span className="text-green-600">{formatCurrency(0)}</span>}</td>
                  <td className="px-3 py-2 text-center">
                    <span className={`badge ${statusBg(row.payment_status)}`}>
                      {row.payment_status?.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}
