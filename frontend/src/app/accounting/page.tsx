'use client';
import DashboardLayout from '@/components/layout/DashboardLayout';

export default function AccountingPage() {
  return (
    <DashboardLayout title="Accounting">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <a href="#" className="card hover:shadow-md transition-shadow">
          <div className="flex items-center gap-4">
            <span className="text-3xl">📒</span>
            <div>
              <h3 className="font-semibold text-gray-900">Chart of Accounts</h3>
              <p className="text-sm text-gray-500">View account structure</p>
            </div>
          </div>
        </a>
        <a href="#" className="card hover:shadow-md transition-shadow">
          <div className="flex items-center gap-4">
            <span className="text-3xl">📝</span>
            <div>
              <h3 className="font-semibold text-gray-900">Journal Entries</h3>
              <p className="text-sm text-gray-500">Manual journal entries</p>
            </div>
          </div>
        </a>
        <a href="#" className="card hover:shadow-md transition-shadow">
          <div className="flex items-center gap-4">
            <span className="text-3xl">⚖️</span>
            <div>
              <h3 className="font-semibold text-gray-900">Trial Balance</h3>
              <p className="text-sm text-gray-500">Verify account balances</p>
            </div>
          </div>
        </a>
        <a href="#" className="card hover:shadow-md transition-shadow">
          <div className="flex items-center gap-4">
            <span className="text-3xl">📊</span>
            <div>
              <h3 className="font-semibold text-gray-900">Income Statement</h3>
              <p className="text-sm text-gray-500">Revenue & expenses</p>
            </div>
          </div>
        </a>
        <a href="#" className="card hover:shadow-md transition-shadow">
          <div className="flex items-center gap-4">
            <span className="text-3xl">🏦</span>
            <div>
              <h3 className="font-semibold text-gray-900">Bank Accounts</h3>
              <p className="text-sm text-gray-500">Manage bank accounts</p>
            </div>
          </div>
        </a>
        <a href="#" className="card hover:shadow-md transition-shadow">
          <div className="flex items-center gap-4">
            <span className="text-3xl">🔄</span>
            <div>
              <h3 className="font-semibold text-gray-900">Reconciliation</h3>
              <p className="text-sm text-gray-500">M-Pesa reconciliation</p>
            </div>
          </div>
        </a>
      </div>
    </DashboardLayout>
  );
}
