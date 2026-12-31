'use client';
import { useState, useEffect } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { usersAPI, settingsAPI } from '@/lib/api';

export default function SettingsPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [settings, setSettings] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState('users');

  useEffect(() => { loadData(); }, []);
  const loadData = async () => {
    try {
      const [uRes, rRes, sRes] = await Promise.all([usersAPI.list(), usersAPI.getRoles(), settingsAPI.list()]);
      setUsers(uRes.data.users); setRoles(rRes.data); setSettings(sRes.data);
    } catch (e) { console.error(e); }
  };

  const handleAssignRole = async (userId: string, roleId: number) => {
    try { await usersAPI.assignRole(userId, roleId); loadData(); } catch (e) { alert('Failed'); }
  };

  return (
    <DashboardLayout title="Settings">
      <div className="flex gap-4 mb-6 border-b">
        {['users', 'roles', 'settings'].map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)} className={`pb-2 px-4 text-sm font-medium border-b-2 transition-colors ${activeTab === tab ? 'border-navy-800 text-navy-800' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {activeTab === 'users' && (
        <div className="card">
          <h3 className="font-semibold mb-4">System Users</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50"><tr>
                <th className="px-3 py-2 text-left">Name</th>
                <th className="px-3 py-2 text-left">Email</th>
                <th className="px-3 py-2 text-left">Roles</th>
                <th className="px-3 py-2 text-left">Assign Role</th>
              </tr></thead>
              <tbody className="divide-y">
                {users.map(u => (
                  <tr key={u.id}>
                    <td className="px-3 py-2 font-medium">{u.name}</td>
                    <td className="px-3 py-2">{u.email}</td>
                    <td className="px-3 py-2">{u.roles?.map((r: any) => <span key={r.id} className="badge bg-navy-100 text-navy-800 mr-1">{r.name.replace('_',' ')}</span>)}</td>
                    <td className="px-3 py-2">
                      <select className="form-select text-xs" onChange={(e) => handleAssignRole(u.id, parseInt(e.target.value))} defaultValue="">
                        <option value="">Assign role...</option>
                        {roles.map((r: any) => <option key={r.id} value={r.id}>{r.description}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="card">
          <h3 className="font-semibold mb-4">System Settings</h3>
          <div className="space-y-4">
            {settings.map((s: any) => (
              <div key={s.id} className="flex items-center gap-4 py-2 border-b">
                <div className="flex-1">
                  <p className="font-medium text-sm">{s.setting_key.replace(/_/g, ' ')}</p>
                  <p className="text-xs text-gray-500">{s.description}</p>
                </div>
                <input type="text" className="form-input w-48" defaultValue={s.setting_value} onBlur={(e) => {
                  if (e.target.value !== s.setting_value) settingsAPI.update(s.setting_key, e.target.value).then(() => loadData());
                }} />
              </div>
            ))}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
