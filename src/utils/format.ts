import type { OlympiadStatus, PaymentStatus } from '../types';

export function formatUzs(amount: number): string {
  if (amount === 0) return 'Bepul';
  return `${amount.toLocaleString('uz-UZ').replace(/,/g, ' ')} so‘m`;
}

export function formatGradeRange(minGrade: number, maxGrade: number): string {
  if (minGrade === maxGrade) return `${minGrade}-sinf`;
  return `${minGrade}–${maxGrade}-sinflar`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getStatusLabel(status?: OlympiadStatus): string {
  if (status === 'active') return 'Faol';
  if (status === 'upcoming') return 'Kutilayotgan';
  return 'Tugagan';
}

export function getStatusTextClass(status?: OlympiadStatus): string {
  if (status === 'active') return 'text-[#059669]';
  if (status === 'upcoming') return 'text-[#D97706]';
  return 'text-[#64748B]';
}

export function getPaymentLabel(status: PaymentStatus): string {
  if (status === 'free') return 'Bepul';
  if (status === 'paid') return 'To‘langan';
  return 'To‘lov kutilmoqda';
}

export function toDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
