type DateTimeValue = Date | string | number;

const asDate = (value: DateTimeValue) => value instanceof Date ? value : new Date(value);
const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const timeFormatter = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function toDatetimeLocal(date: Date | null): string {
  if (!date) return '';
  const pad = (n: number) => String(n).padStart(2, '0');

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDate(value: DateTimeValue): string {
  return dateFormatter.format(asDate(value));
}

export function formatDateTime(value: DateTimeValue): string {
  const date = asDate(value);
  const time = timeFormatter.format(date);
  return `${formatDate(date)} · ${time}`;
}

export function formatSessionDateTime(startTime: DateTimeValue, durationMinutes?: number | null): string {
  const start = asDate(startTime);
  const formattedDate = formatDate(start);
  const startLabel = timeFormatter.format(start);

  if (durationMinutes == null || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    return `${formattedDate} · ${startLabel}`;
  }

  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const endLabel = timeFormatter.format(end);

  return `${formattedDate} · ${startLabel} - ${endLabel}`;
}