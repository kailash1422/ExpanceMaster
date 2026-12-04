import type { DashboardDateFilter } from '../types';

// Formatter utilities for INR currency and Indian date conventions

export const formatINR = (amount: number, showDecimals: boolean = false): string => {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return '₹0';
  }
  
  const absAmount = Math.abs(amount);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: showDecimals ? 2 : 0,
    minimumFractionDigits: showDecimals ? 2 : 0,
  }).format(absAmount);

  return `${amount < 0 ? '-' : ''}₹${formatted}`;
};

export const formatDate = (dateStr?: string): string => {
  if (!dateStr) return '';
  // Support YYYY-MM-DD or ISO
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day.padStart(2, '0')}-${month.padStart(2, '0')}-${year}`;
  }
  return dateStr;
};

export const parseDateToISO = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getDaysDiff = (targetDateStr: string): { days: number; isOverdue: boolean } => {
  if (!targetDateStr) return { days: 0, isOverdue: false };
  const target = new Date(targetDateStr);
  target.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diffTime = target.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return {
    days: Math.abs(diffDays),
    isOverdue: diffDays < 0,
  };
};

export const generateId = (prefix: string): string => {
  const randomStr =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8).toUpperCase()
      : `${Date.now().toString(36).toUpperCase()}${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date();
  const year = now.getFullYear();
  return `${prefix}-${year}-${randomStr}`;
};

export const getCurrentMonthISO = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
};

export const shiftMonth = (monthStr: string, delta: number): string => {
  const [yearPart, monthPart] = monthStr.split('-').map(Number);
  if (!yearPart || !monthPart) return getCurrentMonthISO();
  const shifted = new Date(yearPart, monthPart - 1 + delta, 1);
  return getCurrentMonthISO(shifted);
};

export const formatMonthLabel = (monthStr: string, short: boolean = false): string => {
  const [yearPart, monthPart] = monthStr.split('-').map(Number);
  if (!yearPart || !monthPart) return monthStr;
  const d = new Date(yearPart, monthPart - 1, 1);
  return d.toLocaleDateString('en-IN', {
    month: short ? 'short' : 'long',
    year: 'numeric',
  });
};

export const getDashboardPeriodLabel = (
  filter: DashboardDateFilter,
  short: boolean = false
): string => {
  if (filter.mode === 'all') return 'All Time';
  if (filter.mode === 'month') {
    return formatMonthLabel(filter.selectedMonth, short);
  }
  const start = filter.startDate ? formatDate(filter.startDate) : 'Start';
  const end = filter.endDate ? formatDate(filter.endDate) : 'Today';
  return `${start} – ${end}`;
};

export const isDateInDashboardPeriod = (
  dateStr: string | undefined,
  filter: DashboardDateFilter
): boolean => {
  if (filter.mode === 'all') return true;
  if (!dateStr) return false;
  const isoDate = dateStr.split('T')[0];

  if (filter.mode === 'month') {
    return isoDate.startsWith(filter.selectedMonth);
  }

  if (filter.startDate && isoDate < filter.startDate) return false;
  if (filter.endDate && isoDate > filter.endDate) return false;
  return true;
};
