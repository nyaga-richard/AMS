'use client';

import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatCard from '@/components/common/StatCard';
import { dashboardAPI } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

export default function DashboardPage() {
  const [summary, setSummary] = useState<any>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const [summaryRes, chartRes] = await Promise.all([
        dashboardAPI.getSummary(),
        dashboardAPI.getMonthlyCollection(new Date().getFullYear()),
      ]);
      setSummary(summaryRes.data);
      setChartData(chartRes.data);
    } catch (error) {
      console.error('Dashboard error:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !summary) {
    return (
      <DashboardLayout title="Dashboard">
        <div className="flex items-center justify-center h-64">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-navy-800" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Dashboard">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 mb-8">
        <StatCard title="Total Properties" value={summary?.totalProperties || 0} icon="🏢" color="navy" />
        <StatCard title="Total Apartments" value={summary?.totalApartments || 0} icon="🚪" color="blue" />
        <StatCard title="Occupied" value={summary?.occupiedApartments || 0} icon="✅" color="green" />
        <StatCard title="Vacant" value={summary?.vacantApartments || 0} icon="🔓" color="amber" />
        <StatCard title="Expected Rent" value={summary?.expectedMonthlyRent || 0} icon="💰" color="purple" isCurrency />
        <StatCard title="Occupancy Rate" value={`${summary?.occupancyRate || 0}%`} icon="📊" color="green" />
      </div>

      {/* Financial Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <StatCard title="Rent Collected (This Month)" value={summary?.rentCollected || 0} icon="💵" color="green" isCurrency />
        <StatCard title="Outstanding Rent" value={summary?.outstandingRent || 0} icon="⚠️" color="red" isCurrency />
        <StatCard title="Collection Rate" value={`${summary?.collectionPercentage || 0}%`} icon="📈" color="blue" />
        <StatCard title="Today's Collections" value={summary?.todayCollections || 0} icon="📅" color="green" isCurrency />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        <StatCard title="Monthly Expenses" value={summary?.monthlyExpenses || 0} icon="💸" color="amber" isCurrency />
        <StatCard title="Net Rental Income" value={summary?.netRentalIncome || 0} icon="📊" color="green" isCurrency />
        <StatCard title="M-Pesa Collected" value={summary?.mpesaCollected || 0} icon="📱" color="purple" isCurrency />
        <StatCard title="Unallocated Payments" value={`${summary?.unallocatedPayments || 0} (${formatCurrency(summary?.unallocatedTotal)})`} icon="❓" color="red" />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Monthly Collection Chart */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Monthly Collection Overview</h3>
          <div className="space-y-3">
            {chartData.map((month: any, idx: number) => (
              <div key={idx} className="flex items-center gap-3">
                <span className="w-10 text-xs font-medium text-gray-500">{month.month}</span>
                <div className="flex-1">
                  <div className="relative h-6 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-green-500 rounded-full opacity-80"
                      style={{ width: `${month.expected > 0 ? (month.collected / month.expected) * 100 : 0}%` }}
                    />
                  </div>
                </div>
                <span className="text-xs text-gray-600 w-24 text-right">
                  {formatCurrency(month.collected)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="card">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            <a href="/payments" className="flex items-center p-3 rounded-lg border border-gray-200 hover:bg-green-50 hover:border-green-300 transition-colors">
              <span className="text-2xl mr-3">💰</span>
              <div>
                <p className="text-sm font-medium text-gray-900">Record Payment</p>
                <p className="text-xs text-gray-500">Manual entry</p>
              </div>
            </a>
            <a href="/invoices" className="flex items-center p-3 rounded-lg border border-gray-200 hover:bg-blue-50 hover:border-blue-300 transition-colors">
              <span className="text-2xl mr-3">📄</span>
              <div>
                <p className="text-sm font-medium text-gray-900">Generate Invoices</p>
                <p className="text-xs text-gray-500">Monthly billing</p>
              </div>
            </a>
            <a href="/tenants" className="flex items-center p-3 rounded-lg border border-gray-200 hover:bg-purple-50 hover:border-purple-300 transition-colors">
              <span className="text-2xl mr-3">👥</span>
              <div>
                <p className="text-sm font-medium text-gray-900">Add Tenant</p>
                <p className="text-xs text-gray-500">Register new</p>
              </div>
            </a>
            <a href="/mpesa" className="flex items-center p-3 rounded-lg border border-gray-200 hover:bg-amber-50 hover:border-amber-300 transition-colors">
              <span className="text-2xl mr-3">📱</span>
              <div>
                <p className="text-sm font-medium text-gray-900">M-Pesa</p>
                <p className="text-xs text-gray-500">View transactions</p>
              </div>
            </a>
            <a href="/register" className="flex items-center p-3 rounded-lg border border-gray-200 hover:bg-indigo-50 hover:border-indigo-300 transition-colors">
              <span className="text-2xl mr-3">📋</span>
              <div>
                <p className="text-sm font-medium text-gray-900">Payment Register</p>
                <p className="text-xs text-gray-500">Monthly view</p>
              </div>
            </a>
            <a href="/reports" className="flex items-center p-3 rounded-lg border border-gray-200 hover:bg-rose-50 hover:border-rose-300 transition-colors">
              <span className="text-2xl mr-3">📈</span>
              <div>
                <p className="text-sm font-medium text-gray-900">Reports</p>
                <p className="text-xs text-gray-500">Financial reports</p>
              </div>
            </a>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">System Overview</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="text-center p-4 rounded-lg bg-gray-50">
            <p className="text-3xl font-bold text-navy-800">{summary?.todayPaymentCount || 0}</p>
            <p className="text-sm text-gray-500 mt-1">Payments Today</p>
          </div>
          <div className="text-center p-4 rounded-lg bg-gray-50">
            <p className="text-3xl font-bold text-green-600">{summary?.occupiedApartments || 0}</p>
            <p className="text-sm text-gray-500 mt-1">Active Tenants</p>
          </div>
          <div className="text-center p-4 rounded-lg bg-gray-50">
            <p className="text-3xl font-bold text-amber-600">{summary?.vacantApartments || 0}</p>
            <p className="text-sm text-gray-500 mt-1">Vacant Units</p>
          </div>
          <div className="text-center p-4 rounded-lg bg-gray-50">
            <p className="text-3xl font-bold text-red-600">{summary?.unallocatedPayments || 0}</p>
            <p className="text-sm text-gray-500 mt-1">Unallocated</p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
