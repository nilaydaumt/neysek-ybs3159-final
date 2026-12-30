const dayMs = 86_400_000;

export const dateOf = (timestamp) => timestamp.slice(0, 10);
export const epoch = (timestamp) => Date.parse(timestamp);
export const dayDistance = (start, end) => (epoch(end) - epoch(start)) / dayMs;
export const inPeriod = (day, start, end) => day >= start && day <= end;
export const endOfDay = (day) => `${day}T23:59:59.999+03:00`;

export function isCrmDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = epoch(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

export function isCrmTime(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?\+03:00$/.test(value)
    && isCrmDate(dateOf(value)) && Number.isFinite(epoch(value));
}

export function monthsBefore(day, count) {
  const date = new Date(day);
  const originalDay = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - count + 1);
  date.setUTCDate(0);
  date.setUTCDate(Math.min(originalDay, date.getUTCDate()));
  return date.toISOString().slice(0, 10);
}
