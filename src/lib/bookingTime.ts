// Which tour departures can still be booked online. Shared by the booking
// form and the booking API so both apply the same cutoff.

// Online booking closes this long before a departure. Later requests go
// through WhatsApp so the guide can confirm availability first.
export const MIN_BOOKING_LEAD_HOURS = 2;

// The API accepts a booking that was valid when the visitor picked it and has
// since slipped past the cutoff while they filled in their details.
export const CHECKOUT_GRACE_MINUTES = 30;

// Costa Rica is UTC-6 all year (no daylight saving time).
const COSTA_RICA_UTC_OFFSET_MS = -6 * 3_600_000;

/** The current calendar date in Costa Rica, as "YYYY-MM-DD". */
export function costaRicaDate(now: Date): string {
  return new Date(now.getTime() + COSTA_RICA_UTC_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
}

/**
 * Formats a calendar day as "YYYY-MM-DD" from its local date parts.
 * toISOString() would convert to UTC and shift the day back for visitors in
 * timezones ahead of UTC.
 */
export function toIsoDate(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/**
 * Minutes after midnight for a start time such as "5:00 PM", "5 pm",
 * "5:00 p.m." or "17:00"; null if it can't be read.
 */
export function parseStartTime(time: string): number | null {
  const match = time
    .trim()
    .match(/^(\d{1,2})(?::(\d{2}))?\s*(?:([ap])\.?\s*m\.?)?$/i);
  if (!match) return null;

  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const meridiem = match[3]?.toLowerCase();

  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (meridiem === "p" ? 12 : 0);
  } else if (match[2] === undefined) {
    return null; // A bare "5" doesn't say morning or afternoon.
  }
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Midnight in Costa Rica at the start of the given day, in epoch ms. */
function costaRicaMidnight(isoDate: string): number | null {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const utcMidnight = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );
  // Rejects dates that don't exist, like 2026-02-31.
  if (new Date(utcMidnight).toISOString().slice(0, 10) !== isoDate) return null;
  return utcMidnight - COSTA_RICA_UTC_OFFSET_MS;
}

/**
 * Whether a departure can still be booked online: it has to start at least
 * MIN_BOOKING_LEAD_HOURS from `now`, less any grace period.
 *
 * A start time that can't be read is never treated as closed on its own, so a
 * formatting quirk in the tour data can't block bookings; the date still has
 * to be today or later in Costa Rica.
 */
export function isDepartureBookable(
  isoDate: string,
  time: string,
  now: Date,
  graceMinutes = 0
): boolean {
  const midnight = costaRicaMidnight(isoDate);
  if (midnight === null) return false;

  const startMinutes = parseStartTime(time);
  if (startMinutes === null) return isoDate >= costaRicaDate(now);

  const departure = midnight + startMinutes * 60_000;
  const cutoff =
    departure - MIN_BOOKING_LEAD_HOURS * 3_600_000 + graceMinutes * 60_000;
  return now.getTime() <= cutoff;
}
