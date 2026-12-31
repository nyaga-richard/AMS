'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: '📊' },
  { name: 'Properties', href: '/properties', icon: '🏢' },
  { name: 'Apartments', href: '/apartments', icon: '🚪' },
  { name: 'Tenants', href: '/tenants', icon: '👥' },
  { name: 'Rent Invoices', href: '/invoices', icon: '📄' },
  { name: 'Payments', href: '/payments', icon: '💰' },
  { name: 'M-Pesa Transactions', href: '/mpesa', icon: '📱' },
  { name: 'Payment Register', href: '/register', icon: '📋' },
  { name: 'Expenses', href: '/expenses', icon: '💸' },
  { name: 'Landlords', href: '/landlords', icon: '🏠' },
  { name: 'Accounting', href: '/accounting', icon: '📒' },
  { name: 'Reports', href: '/reports', icon: '📈' },
  { name: 'Users', href: '/settings', icon: '⚙️' },
  { name: 'Audit Logs', href: '/audit-logs', icon: '📝' },
];

export default function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} />
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 transform bg-navy-900 transition-transform duration-200 ease-in-out lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex h-16 items-center px-6 border-b border-navy-700">
            <Link href="/dashboard" className="flex items-center">
              <span className="text-2xl">🏢</span>
              <div className="ml-3">
                <h1 className="text-lg font-bold text-white">AMS</h1>
                <p className="text-xs text-navy-400">Property Management</p>
              </div>
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-4">
            <ul className="space-y-1">
              {navigation.map((item) => {
                const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
                return (
                  <li key={item.name}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-navy-700 text-white'
                          : 'text-navy-300 hover:bg-navy-800 hover:text-white'
                      }`}
                    >
                      <span className="mr-3 text-base">{item.icon}</span>
                      {item.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* User section */}
          <div className="border-t border-navy-700 p-4">
            <div className="flex items-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-700 text-sm font-medium text-white">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{user?.name || 'User'}</p>
                <p className="text-xs text-navy-400 truncate">{user?.roles?.[0]?.name?.replace('_', ' ') || 'User'}</p>
              </div>
              <button
                onClick={logout}
                className="ml-2 text-navy-400 hover:text-white"
                title="Logout"
              >
                🚪
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
