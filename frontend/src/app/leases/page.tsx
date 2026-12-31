'use client';
import DashboardLayout from '@/components/layout/DashboardLayout';

export default function LeasesPage() {
  return (
    <DashboardLayout title="Leases">
      <div className="card text-center py-12">
        <p className="text-4xl mb-4">📋</p>
        <h3 className="text-lg font-semibold text-gray-900">Lease Management</h3>
        <p className="text-gray-500 mt-2">Leases are managed through the Tenants page when checking in tenants to apartments.</p>
      </div>
    </DashboardLayout>
  );
}
