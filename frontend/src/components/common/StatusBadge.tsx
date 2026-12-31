'use client';

import { getStatusColor } from '@/lib/utils';

export default function StatusBadge({ status }: { status: string }) {
  const label = status?.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || 'Unknown';
  return (
    <span className={`badge ${getStatusColor(status)}`}>
      {label}
    </span>
  );
}
