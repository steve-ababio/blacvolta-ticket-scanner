import { apiClient } from './apiClient';
import { BvEvent, UserRole } from '@/domain/models';

export interface FetchEventsParams {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  userType?: UserRole | string;
  role?: UserRole | string;
  page?: number;
  limit?: number;
}

export interface PaginatedEventsResult {
  events: BvEvent[];
  page: number;
  hasMore: boolean;
}

export const EventService = {
  /**
   * Retrieves events the signed-in user is permitted to access based on `userType`.
   * Uses the real BlacVolta endpoints:
   * - `userType === 'admin'`: `/api/events`
   * - `userType === 'merchant'` (or staff): `/api/v2/merchant/events`
   */
  async getEvents(params: FetchEventsParams): Promise<PaginatedEventsResult> {
    const {
      startDate,
      endDate,
      userType,
      role,
      page = 1,
      limit = 15,
    } = params;

    const resolvedUserType = (userType || role || 'merchant')
      .toString()
      .toLowerCase();

    const endpoint =
      resolvedUserType === 'admin' ? '/api/events' : '/api/v2/merchant/events';

    const query = new URLSearchParams({
      start_date: startDate,
      end_date: endDate,
      page: String(page),
      limit: String(limit),
      status: 'published',
    });

    const response = await apiClient.get(`${endpoint}?${query.toString()}`);
    const rawEvents =
      response.data?.data?.events ??
      response.data?.events ??
      (Array.isArray(response.data?.data) ? response.data.data : []);

    const events = (Array.isArray(rawEvents) ? rawEvents : []) as BvEvent[];

    return {
      events,
      page,
      hasMore: events.length >= limit,
    };
  },
};

