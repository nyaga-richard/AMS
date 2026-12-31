'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuthStore();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-navy-900 items-center justify-center p-12">
        <div className="max-w-md text-white">
          <div className="mb-8">
            <h1 className="text-4xl font-bold">🏢 AMS</h1>
            <p className="mt-2 text-navy-300">Apartment Management System</p>
          </div>
          <h2 className="text-2xl font-semibold mb-4">Manage Your Properties with Ease</h2>
          <p className="text-navy-300 leading-relaxed">
            Automate rent collection, M-Pesa payment processing, tenant management, 
            invoicing, and financial reporting — all in one powerful platform.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-4">
            <div className="rounded-lg bg-navy-800 p-4">
              <p className="text-2xl font-bold text-green-400">M-Pesa</p>
              <p className="text-sm text-navy-300">Paybill Integration</p>
            </div>
            <div className="rounded-lg bg-navy-800 p-4">
              <p className="text-2xl font-bold text-blue-400">Auto</p>
              <p className="text-sm text-navy-300">Payment Allocation</p>
            </div>
            <div className="rounded-lg bg-navy-800 p-4">
              <p className="text-2xl font-bold text-amber-400">Real-time</p>
              <p className="text-sm text-navy-300">Dashboard Analytics</p>
            </div>
            <div className="rounded-lg bg-navy-800 p-4">
              <p className="text-2xl font-bold text-purple-400">Multi</p>
              <p className="text-sm text-navy-300">Property Support</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right panel - Login form */}
      <div className="flex w-full lg:w-1/2 items-center justify-center p-8 bg-gray-50">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8 text-center">
            <h1 className="text-3xl font-bold text-navy-900">🏢 AMS</h1>
            <p className="text-gray-500">Apartment Management System</p>
          </div>

          <div className="bg-white rounded-2xl shadow-xl p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome back</h2>
            <p className="text-gray-500 mb-6">Sign in to your account to continue</p>

            {error && (
              <div className="mb-4 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="form-input"
                  placeholder="admin@apartment-ms.com"
                  required
                />
              </div>

              <div>
                <label className="form-label">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="form-input"
                  placeholder="••••••••"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Signing in...
                  </span>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>

            <div className="mt-6 text-center text-sm text-gray-500">
              <p>Demo credentials:</p>
              <p className="font-mono text-xs mt-1">admin@apartment-ms.com / admin123</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
