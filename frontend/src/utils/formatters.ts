export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatEventDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function hasEventStarted(isoString: string): boolean {
  const timestamp = Date.parse(isoString);
  return !Number.isNaN(timestamp) && timestamp <= Date.now();
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200',
  conference: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  sports: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  theatre: 'bg-amber-100 text-amber-800 border-amber-200',
};

export function getCategoryBadgeClass(category: string): string {
  return (
    CATEGORY_STYLES[category.toLowerCase()] ?? 'bg-slate-100 text-slate-700 border-slate-200'
  );
}
