'use client';
import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { reportsAPI } from '@/lib/api';
import { formatCurrency, formatDate, getCurrentMonth, getCurrentYear } from '@/lib/utils';

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState('rent-collection');
  const [reportData, setReportData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [month, setMonth] = useState(getCurrentMonth());
  const [year, setYear] = useState(getCurrentYear());

  const loadReport = async (type: string) => {
    setActiveReport(type);
    setLoading(true);
    try {
      if (type === 'rent-collection') {
        const res = await reportsAPI.rentCollection({ month, year });
        setReportData(res.data);
      } else if (type === 'outstanding') {
        const res = await reportsAPI.outstanding();
        setReportData(res.data);
      } else if (type === 'occupancy') {
        const res = await reportsAPI.occupancy();
        setReportData(res.data);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleExport = async () => {
    try {
      const res = await reportsAPI.exportExcel(activeReport, { month, year });
      const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${activeReport}-${year}-${month}.xlsx`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { alert('Export failed'); }
  };

  const reportTypes = [
    { id: 'rent-collection', name: 'Rent Collection Register', icon: '📋' },
    { id: 'outstanding', name: 'Outstanding Rent', icon: '⚠️' },
    { id: 'occupancy', name: 'Occupancy Report', icon: '📊' },
  ];

  return (
    <DashboardLayout title="Reports">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Report types sidebar */}
        <div className="card">
          <h3 className="font-semibold text-gray-900 mb-3">Reports</h3>
          <div className="space-y-1">
            {reportTypes.map(rt => (
              <button key={rt.id} onClick={() => loadReport(rt.id)}
                className={`w-full text-left flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${activeReport === rt.id ? 'bg-navy-800 text-white' : 'text-gray-700 hover:bg-gray-100'}`}>
                <span>{rt.icon}</span>{rt.name}
              </button>
            ))}
          </div>
        </div>

        {/* Report content */}
        <div className="lg:col-span-3">
          <div className="flex items-center justify-between mb-4">
            <div className="flex gap-3">
              {(activeReport === 'rent-collection') && (
                <>
                  <select className="form-select" value={month} onChange={(e) => { setMonth(parseInt(e.target.value)); }}>
                    {['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((m,i) => i>0 && <option key={i} value={i}>{m}</option>)}
                  </select>
                  <select className="form-select" value={year} onChange={(e) => setYear(parseInt(e.target.value))}>
                    {[2024,2025,2026,2027].map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                </>
              )}
              <button onClick={() => loadReport(activeReport)} className="btn-secondary">Generate</button>
            </div>
            <button onClick={handleExport} className="btn-success">📊 Export Excel</button>
          </div>

          <div className="card">
            {loading ? (
              <div className="flex items-center justify-center py-12"><div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-navy-800" /></div>
            ) : reportData.length === 0 ? (
              <p className="text-center text-gray-500 py-12">Select a report and click Generate</p>
            ) : activeReport === 'rent-collection' ? (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left">Property</th>
                      <th className="px-3 py-2 text-left">Apt</th>
                      <th className="px-3 py-2 text-left">Ref</th>
                      <th className="px-3 py-2 text-left">Tenant</th>
                      <th className="px-3 py-2 text-right">Rent</th>
                      <th className="px-3 py-2 text-right">Invoiced</th>
                      <th className="px-3 py-2 text-right">Paid</th>
                      <th className="px-3 py-2 text-right">Balance</th>
                      <th className="px-3 py-2 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {reportData.map((row, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="px-3 py-2">{row.property_name}</td>
                        <td className="px-3 py-2 font-medium">{row.apartment_number}</td>
                        <td className="px-3 py-2 font-mono text-xs">{row.payment_reference}</td>
                        <td className="px-3 py-2">{row.tenant_name || '-'}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(row.monthly_rent)}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(row.invoiced)}</td>
                        <td className="px-3 py-2 text-right text-green-600">{formatCurrency(row.paid)}</td>
                        <td className="px-3 py-2 text-right">{parseFloat(row.balance) > 0 ? <span className="text-red-600">{formatCurrency(row.balance)}</span> : formatCurrency(0)}</td>
                        <td className="px-3 py-2 text-center"><span className={`badge ${row.status === 'paid' ? 'bg-green-100 text-green-800' : row.status === 'partial' ? 'bg-amber-100 text-amber-800' : row.status === 'unpaid' || row.status === 'overdue' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-600'}`}>{row.status || '-'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : activeReport === 'outstanding' ? (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50"><tr>
                    <th className="px-3 py-2 text-left">Invoice #</th>
                    <th className="px-3 py-2 text-left">Tenant</th>
                    <th className="px-3 py-2 text-left">Apartment</th>
                    <th className="px-3 py-2 text-left">Property</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    <th className="px-3 py-2 text-right">Paid</th>
                    <th className="px-3 py-2 text-right">Outstanding</th>
                  </tr></thead>
                  <tbody className="divide-y">
                    {reportData.map((row, i) => (
                      <tr key={i}><td className="px-3 py-2 font-mono text-xs">{row.invoice_number}</td><td className="px-3 py-2">{row.tenant_name}</td><td className="px-3 py-2">{row.apartment_number}</td><td className="px-3 py-2">{row.property_name}</td><td className="px-3 py-2 text-right">{formatCurrency(row.total_amount)}</td><td className="px-3 py-2 text-right text-green-600">{formatCurrency(row.amount_paid)}</td><td className="px-3 py-2 text-right text-red-600 font-medium">{formatCurrency(row.outstanding_balance)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50"><tr>
                    <th className="px-3 py-2 text-left">Property</th>
                    <th className="px-3 py-2 text-right">Total</th>
                    <th className="px-3 py-2 text-right">Occupied</th>
                    <th className="px-3 py-2 text-right">Vacant</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                  </tr></thead>
                  <tbody className="divide-y">
                    {reportData.map((row, i) => (
                      <tr key={i}><td className="px-3 py-2 font-medium">{row.property_name}</td><td className="px-3 py-2 text-right">{row.total}</td><td className="px-3 py-2 text-right text-green-600">{row.occupied}</td><td className="px-3 py-2 text-right text-gray-500">{row.vacant}</td><td className="px-3 py-2 text-right font-medium">{row.total > 0 ? Math.round((parseInt(row.occupied)/parseInt(row.total))*100) : 0}%</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
