'use client';

import { formatCurrency } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: number | string;
  prefix?: string;
  suffix?: string;
  icon?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  color?: 'green' | 'blue' | 'amber' | 'red' | 'purple' | 'navy';
  isCurrency?: boolean;
}

const colorMap = {
  green: 'bg-green-50 text-green-700 border-green-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
  navy: 'bg-navy-50 text-navy-700 border-navy-200',
};

const iconBgMap = {
  green: 'bg-green-100',
  blue: 'bg-blue-100',
  amber: 'bg-amber-100',
  red: 'bg-red-100',
  purple: 'bg-purple-100',
  navy: 'bg-navy-100',
};

export default function StatCard({ title, value, prefix, suffix, icon, trend, trendValue, color = 'navy', isCurrency = false }: StatCardProps) {
  const displayValue = isCurrency ? formatCurrency(value) : value;

  return (
    <div className={`stat-card border ${colorMap[color]}`}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">
            {prefix}{displayValue}{suffix}
          </p>
          {trend && trendValue && (
            <p className={`mt-1 text-xs font-medium ${trend === 'up' ? 'text-green-600' : trend === 'down' ? 'text-red-600' : 'text-gray-500'}`}>
              {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'} {trendValue}
            </p>
          )}
        </div>
        {icon && (
          <div className={`rounded-lg p-2.5 ${iconBgMap[color]}`}>
            <span className="text-xl">{icon}</span>
          </div>
        )}
      </div>
    </div>
  );
}
