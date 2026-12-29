// Pure time zone helpers, usable in Convex and in the browser.

export const DEFAULT_TIME_ZONE = "Europe/Berlin";

export function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** The wall clock in a time zone, as "YYYY-MM-DDTHH:mm". */
export function wallTime(instant: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** The point in time at which clocks in `timeZone` show `local`. */
export function toInstant(local: string, timeZone: string): number {
  const asUtc = Date.parse(`${local}Z`);
  const offsetAt = (instant: number) =>
    Date.parse(`${wallTime(instant, timeZone)}Z`) - instant;
  // A second pass corrects times close to a daylight saving change.
  return asUtc - offsetAt(asUtc - offsetAt(asUtc));
}
