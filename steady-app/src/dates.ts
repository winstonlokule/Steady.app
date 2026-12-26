// All dates are "YYYY-MM-DD" strings. Arithmetic is done in UTC so DST never shifts a day.
const MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');
const toUtc = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fromUtc = (t: number) => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const addDays = (s: string, n: number) => fromUtc(toUtc(s) + n * MS);
export const diffDays = (a: string, b: string) => Math.round((toUtc(b) - toUtc(a)) / MS);
/** 1 = Monday .. 7 = Sunday */
export const weekday = (s: string) => new Date(toUtc(s)).getUTCDay() || 7;
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && fromUtc(toUtc(s)) === s;

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmt = (s: string) => `${WEEKDAYS[weekday(s) - 1]} ${Number(s.slice(8))} ${MONTHS[Number(s.slice(5, 7)) - 1]}`;
export const fmtShort = (s: string) => `${Number(s.slice(8))} ${MONTHS[Number(s.slice(5, 7)) - 1]}`;
