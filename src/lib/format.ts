import { zoneCity } from "./timeZones";

const euro = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
});

export const formatCents = (cents: number) => euro.format(cents / 100);

/** "1.234,5" or "1234.50" to cents, without floating point math. */
export function parseEuro(input: string): number | null {
  let text = input.replace(/[\s€]/g, "");
  if (text.includes(",")) text = text.replace(/\./g, "").replace(",", ".");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const cents =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export const centsToInput = (cents: number) =>
  `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;

const pad = (n: number) => String(n).padStart(2, "0");

export const toDateString = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Stored values carry no time zone, so they are formatted as UTC.
export function formatDate(
  date: string,
  options: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  },
) {
  return new Intl.DateTimeFormat("de-DE", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
}

export const formatDateTime = (value: string) =>
  `${formatDate(value, {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })}, ${value.slice(11)} Uhr`;

/** Only the days of a multi-day event, without the times. */
export function formatEventDays(start: string, end: string) {
  const options: Intl.DateTimeFormatOptions = {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  };
  return `${formatDate(start, options)} – ${formatDate(end, options)}`;
}

function formatRange(start: string, end: string) {
  if (start.slice(0, 10) === end.slice(0, 10)) {
    return `${formatDateTime(start)} – ${end.slice(11)} Uhr`;
  }
  return `${formatDateTime(start)} – ${formatDateTime(end)}`;
}

/** Names the time zone only if it differs from the trip's. */
export function formatEventTime(
  event: { startsAt: string; endsAt?: string; timeZone?: string },
  groupZone: string | undefined,
) {
  const time = event.endsAt
    ? formatRange(event.startsAt, event.endsAt)
    : formatDateTime(event.startsAt);
  return event.timeZone && event.timeZone !== groupZone
    ? `${time} (Ortszeit ${zoneCity(event.timeZone)})`
    : time;
}

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
