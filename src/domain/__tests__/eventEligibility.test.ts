import { computeEventMetrics, evaluateEventEligibility } from '../eventEligibility';
import { BvEvent } from '../models';

describe('eventEligibility — Event Operational State & Scanning Guards', () => {
  const now = new Date('2026-11-11T18:00:00Z');

  const baseEvent: BvEvent = {
    id: 10,
    title: 'BlacVolta Friday Live',
    status: 'published',
    start_date: '2026-11-11T17:00:00Z',
    end_date: '2026-11-11T23:59:00Z',
    tickets: [
      {
        id: '1',
        name: 'Regular',
        price: 100,
        currency: 'GHS',
        quantity_total: 200,
        quantity_sold: 150,
        quantity_available: 50,
        status: 'On Sale',
      },
      {
        id: '2',
        name: 'VIP',
        price: 300,
        currency: 'GHS',
        quantity_total: 50,
        quantity_sold: 40,
        quantity_available: 10,
        status: 'On Sale',
      },
    ],
  };

  it('allows scanning for ongoing published events', () => {
    const res = evaluateEventEligibility(baseEvent, now);
    expect(res.operationalState).toBe('ongoing');
    expect(res.canScan).toBe(true);
  });

  it('disables scanning for future upcoming events on a different day', () => {
    const futureEvent: BvEvent = {
      ...baseEvent,
      start_date: '2026-12-25T18:00:00Z',
      end_date: '2026-12-25T23:59:00Z',
    };
    const res = evaluateEventEligibility(futureEvent, now);
    expect(res.operationalState).toBe('upcoming');
    expect(res.canScan).toBe(false);
  });

  it('disables scanning for completed, cancelled, or paused events', () => {
    const pastEvent: BvEvent = {
      ...baseEvent,
      start_date: '2026-10-01T18:00:00Z',
      end_date: '2026-10-01T23:00:00Z',
    };
    expect(evaluateEventEligibility(pastEvent, now).operationalState).toBe('completed');
    expect(evaluateEventEligibility(pastEvent, now).canScan).toBe(false);

    const cancelledEvent: BvEvent = {
      ...baseEvent,
      status: 'cancelled',
    };
    expect(evaluateEventEligibility(cancelledEvent, now).operationalState).toBe('cancelled');
    expect(evaluateEventEligibility(cancelledEvent, now).canScan).toBe(false);

    const pausedEvent: BvEvent = {
      ...baseEvent,
      status: 'paused',
    };
    expect(evaluateEventEligibility(pausedEvent, now).operationalState).toBe('paused');
    expect(evaluateEventEligibility(pausedEvent, now).canScan).toBe(false);
  });

  it('computes ticket summary metrics accurately from backend tiers', () => {
    const metrics = computeEventMetrics(baseEvent);
    expect(metrics.totalCapacity).toBe(250);
    expect(metrics.totalSold).toBe(190);
    expect(metrics.totalAvailable).toBe(60);
  });
});

