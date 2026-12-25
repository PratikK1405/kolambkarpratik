export function cn(...values: (string | false | null | undefined)[]): string {
  return values.filter(Boolean).join(' ');
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Format a YYYY-MM-DD date as "Feb 2026". */
export function formatMonth(value: string | null | undefined): string {
  if (!value) return '';
  const [year, month] = value.slice(0, 10).split('-');
  const index = Number(month) - 1;
  if (!year || index < 0 || index > 11) return value;
  return `${MONTHS[index]} ${year}`;
}

export function formatDate(value: string | null | undefined, timeZone = 'Asia/Kolkata'): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).format(date);
}

export function formatRange(start: string | null, end: string | null, isCurrent = false): string {
  const startLabel = formatMonth(start);
  if (isCurrent) return `${startLabel} – Present`;
  const endLabel = formatMonth(end);
  return endLabel ? `${startLabel} – ${endLabel}` : startLabel;
}

export function readingLabel(minutes: number): string {
  return `${minutes} min read`;
}

export function availabilityLabel(status: string | undefined): string {
  switch (status) {
    case 'OPEN_TO_WORK':
      return 'Open to work';
    case 'EMPLOYED':
      return 'Employed';
    case 'NOT_LOOKING':
      return 'Not looking';
    default:
      return 'Open to work';
  }
}

export function initialsFrom(value: string | undefined): string {
  if (!value) return 'PK';
  const parts = value.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || 'PK';
}

export function friendlyError(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Try again.';
}

export function platformLabel(platform: string, label?: string | null): string {
  if (label && label.trim()) return label;
  if (platform === 'GITHUB') return 'GitHub';
  if (platform === 'LINKEDIN') return 'LinkedIn';
  if (platform === 'EMAIL') return 'Email';
  return platform.charAt(0) + platform.slice(1).toLowerCase();
}
