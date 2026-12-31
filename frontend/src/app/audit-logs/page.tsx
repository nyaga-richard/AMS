'use client';
import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Table from '@/components/common/Table';
import { auditAPI } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  useEffect(() => { loadData(); }, [page]);
  const loadData = async () => {
    try { setLoading(true); const res = await auditAPI.list({ page, limit: 50 }); setLogs(res.data.logs); setTotal(res.data.total); }
    catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const columns = [
    { key: 'created_at', header: 'Date/Time', render: (v: string) => formatDateTime(v) },
    { key: 'user_name', header: 'User', render: (v: string, row: any) => v || row.user_email || 'System' },
    { key: 'action', header: 'Action', render: (v: string) => <span className="badge bg-navy-100 text-navy-800">{v}</span> },
    { key: 'entity_type', header: 'Entity', render: (v: string) => <span className="font-mono text-xs">{v}</span> },
    { key: 'description', header: 'Description', render: (v: string) => <span className="max-w-md truncate block">{v || '-'}</span> },
    { key: 'ip_address', header: 'IP', render: (v: string) => <span className="font-mono text-xs">{v || '-'}</span> },
  ];

  return (
    <DashboardLayout title="Audit Logs">
      <div className="mb-4 text-sm text-gray-500">Total entries: {total}</div>
      <Table columns={columns} data={logs} loading={loading} emptyMessage="No audit logs" />
      {total > 50 && (
        <div className="flex justify-center gap-2 mt-4">
          <button onClick={() => setPage(Math.max(1, page-1))} disabled={page === 1} className="btn-secondary btn-sm">Previous</button>
          <span className="text-sm text-gray-500 py-1">Page {page} of {Math.ceil(total/50)}</span>
          <button onClick={() => setPage(page+1)} disabled={page >= Math.ceil(total/50)} className="btn-secondary btn-sm">Next</button>
        </div>
      )}
    </DashboardLayout>
  );
}
