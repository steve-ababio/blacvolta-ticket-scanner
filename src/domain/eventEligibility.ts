import { BvEvent, EventOperationalState } from './models';

export interface EventEligibilityInfo {
  operationalState: EventOperationalState;
  label: string;
  canScan: boolean;
  reason?: string;
}

export interface EventTicketMetrics {
  totalCapacity: number | null;
  totalSold: number | null;
  totalAvailable: number | null;
  checkedInCount: number | null;
  remainingAdmissions: number | null;
}

/**
 * Early check-in grace window (hours before event start_date that gate scanning is allowed to open)
 * and post-end grace window (hours after end_date for late check-ins).
 */
const EARLY_CHECKIN_GRACE_MS = 6 * 60 * 60 * 1000; // 6 hours before start
const LATE_CHECKIN_GRACE_MS = 4 * 60 * 60 * 1000;  // 4 hours after end

/**
 * Determines the operational state and scanning eligibility of an event.
 * Per Requirement 3 (Journey B) & 13.3:
 * "Clearly distinguish an event that is upcoming, ongoing, completed, cancelled, or paused.
 * Only events eligible for verification should expose the Start Scanning action."
 */
export function evaluateEventEligibility(
  event: BvEvent,
  now: Date = new Date()
): EventEligibilityInfo {
  const rawStatus = (event.status || 'published').toLowerCase();

  if (rawStatus === 'cancelled') {
    return {
      operationalState: 'cancelled',
      label: 'Cancelled',
      canScan: false,
      reason: 'This event has been cancelled and cannot accept ticket check-ins.',
    };
  }

  if (rawStatus === 'paused' || rawStatus === 'draft') {
    return {
      operationalState: 'paused',
      label: rawStatus === 'draft' ? 'Draft / Paused' : 'Paused',
      canScan: false,
      reason: 'Check-in is currently paused for this event.',
    };
  }

  if (rawStatus === 'archived') {
    return {
      operationalState: 'completed',
      label: 'Completed',
      canScan: false,
      reason: 'This event has ended and is archived.',
    };
  }

  const startMs = new Date(event.start_date).getTime();
  const endMs = new Date(event.end_date).getTime();
  const nowMs = now.getTime();

  if (!isNaN(endMs) && nowMs > endMs + LATE_CHECKIN_GRACE_MS) {
    return {
      operationalState: 'completed',
      label: 'Completed',
      canScan: false,
      reason: 'This event has already concluded. Ticket scanning is closed.',
    };
  }

  if (!isNaN(startMs) && nowMs < startMs - EARLY_CHECKIN_GRACE_MS) {
    // Check if the event is on the same calendar day (allow same-day gate prep/scanning)
    const startDay = new Date(event.start_date);
    const isSameCalendarDay =
      startDay.getFullYear() === now.getFullYear() &&
      startDay.getMonth() === now.getMonth() &&
      startDay.getDate() === now.getDate();

    if (!isSameCalendarDay) {
      return {
        operationalState: 'upcoming',
        label: 'Upcoming',
        canScan: false,
        reason: 'Gate check-in opens on the day of the event.',
      };
    }
  }

  return {
    operationalState: 'ongoing',
    label: 'Ongoing • Gate Open',
    canScan: true,
  };
}

/**
 * Extracts only the summary metrics actually supplied by the backend (Section 6).
 */
export function computeEventMetrics(event: BvEvent): EventTicketMetrics {
  const tiers = Array.isArray(event.tickets) ? event.tickets : [];

  if (tiers.length === 0) {
    const sold = typeof event.total_tickets_sold === 'number' ? event.total_tickets_sold : null;
    const checkedIn = typeof event.checked_in_count === 'number' ? event.checked_in_count : null;
    return {
      totalCapacity: typeof event.max_attendees === 'number' ? event.max_attendees : null,
      totalSold: sold,
      totalAvailable: null,
      checkedInCount: checkedIn,
      remainingAdmissions:
        sold !== null && checkedIn !== null ? Math.max(0, sold - checkedIn) : null,
    };
  }

  let totalCapacity = 0;
  let totalSold = 0;
  let totalAvailable = 0;
  let checkedInSum = 0;
  let hasCheckedInField = typeof event.checked_in_count === 'number';

  for (const tier of tiers) {
    totalCapacity += Number(tier.quantity_total) || 0;
    totalSold += Number(tier.quantity_sold) || 0;
    totalAvailable += Number(tier.quantity_available) || 0;
    if (typeof tier.checked_in_count === 'number') {
      hasCheckedInField = true;
      checkedInSum += tier.checked_in_count;
    }
  }

  const finalCheckedIn =
    typeof event.checked_in_count === 'number'
      ? event.checked_in_count
      : hasCheckedInField
      ? checkedInSum
      : null;

  return {
    totalCapacity,
    totalSold,
    totalAvailable,
    checkedInCount: finalCheckedIn,
    remainingAdmissions:
      finalCheckedIn !== null ? Math.max(0, totalSold - finalCheckedIn) : null,
  };
}

