'use client';
import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';

export default function TenantStatementPage() {
  return (
    <DashboardLayout title="Tenant Statement">
      <div className="card">
        <p className="text-gray-500">Tenant statements can be generated from the Tenants page.</p>
      </div>
    </DashboardLayout>
  );
}
