/**
 * Customers must book at least MIN_BOOKING_LEAD_HOURS ahead so there is time
 * to arrange a driver. Pickup times are UK times, so "now" is read in UK time
 * whatever time zone the customer's device uses. The server enforces the same
 * rule (backend/src/modules/bookings/bookingLeadTime.js).
 */
export const MIN_BOOKING_LEAD_HOURS = 6;
export const BOOKING_TIME_ZONE = 'Europe/London';

/** Shown when a customer picks a pickup time that is too soon. */
export const PICKUP_TOO_SOON_MESSAGE = `To ensure the best possible availability, please book at least ${MIN_BOOKING_LEAD_HOURS} hours in advance. Thank you!`;

/** Pickup times are offered in steps of this many minutes. */
const TIME_STEP_MINUTES = 5;

/**
 * The earliest pickup a customer may choose: now plus the lead time, rounded
 * up to the next time step, as UK `{ date: 'YYYY-MM-DD', time: 'HH:MM' }`.
 */
export const getEarliestPickup = (now = new Date()) => {
  const stepMs = TIME_STEP_MINUTES * 60 * 1000;
  const earliestMs = now.getTime() + MIN_BOOKING_LEAD_HOURS * 60 * 60 * 1000;
  const rounded = new Date(Math.ceil(earliestMs / stepMs) * stepMs);

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: BOOKING_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(rounded)
      .map((part) => [part.type, part.value])
  );

  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
};

/** True when the chosen pickup is earlier than the earliest allowed one. */
export const isPickupTooSoon = (pickupDate, pickupTime, earliest) =>
  `${pickupDate}T${pickupTime}` < `${earliest.date}T${earliest.time}`;
