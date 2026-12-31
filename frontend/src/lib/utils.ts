// Format currency in KES
export const formatCurrency = (amount: number | string | null | undefined): string => {
  const num = typeof amount === 'string' ? parseFloat(amount) : (amount || 0);
  return `KES ${num.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

// Format date
export const formatDate = (date: string | Date | null | undefined): string => {
  if (!date) return '-';
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Format date time
export const formatDateTime = (date: string | Date | null | undefined): string => {
  if (!date) return '-';
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('en-KE', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

// Get month name
export const getMonthName = (month: number): string => {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return months[month - 1] || '';
};

// Get short month name
export const getShortMonthName = (month: number): string => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[month - 1] || '';
};

// Payment status colors
export const getStatusColor = (status: string): string => {
  const colors: Record<string, string> = {
    paid: 'bg-green-100 text-green-800',
    partial: 'bg-amber-100 text-amber-800',
    unpaid: 'bg-red-100 text-red-800',
    overdue: 'bg-red-200 text-red-900',
    credit: 'bg-blue-100 text-blue-800',
    active: 'bg-green-100 text-green-800',
    inactive: 'bg-gray-100 text-gray-800',
    vacant: 'bg-gray-100 text-gray-800',
    occupied: 'bg-green-100 text-green-800',
    reserved: 'bg-blue-100 text-blue-800',
    under_maintenance: 'bg-amber-100 text-amber-800',
    matched: 'bg-green-100 text-green-800',
    unallocated: 'bg-amber-100 text-amber-800',
    pending: 'bg-amber-100 text-amber-800',
    completed: 'bg-green-100 text-green-800',
    reversed: 'bg-red-100 text-red-800',
    submitted: 'bg-blue-100 text-blue-800',
    assigned: 'bg-indigo-100 text-indigo-800',
    in_progress: 'bg-amber-100 text-amber-800',
    cancelled: 'bg-gray-100 text-gray-800',
    approved: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
  };
  return colors[status] || 'bg-gray-100 text-gray-800';
};

// Status dot colors
export const getStatusDot = (status: string): string => {
  const colors: Record<string, string> = {
    paid: 'bg-green-500',
    partial: 'bg-amber-500',
    unpaid: 'bg-red-500',
    overdue: 'bg-red-600',
    active: 'bg-green-500',
    vacant: 'bg-gray-400',
    occupied: 'bg-green-500',
  };
  return colors[status] || 'bg-gray-400';
};

// Truncate text
export const truncate = (text: string, length: number): string => {
  if (!text) return '';
  return text.length > length ? text.substring(0, length) + '...' : text;
};

// Mask phone number
export const maskPhone = (phone: string): string => {
  if (!phone || phone.length < 7) return phone || '';
  return phone.substring(0, 4) + '***' + phone.substring(phone.length - 3);
};

// Download blob as file
export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

// Current date helpers (Africa/Nairobi timezone)
export const getCurrentMonth = (): number => {
  return new Date().getMonth() + 1;
};

export const getCurrentYear = (): number => {
  return new Date().getFullYear();
};
