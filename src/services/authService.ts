import { apiClient } from './apiClient';
import { AuthTokens, AuthUser, LoginResponseDto, UserRole } from '@/domain/models';

export interface ParsedAuthSession {
  user: AuthUser;
  tokens: AuthTokens;
}

export const AuthService = {
  /**
   * Authenticates a merchant/staff/admin user against POST /api/auth/login
   */
  async login(email: string, password: string): Promise<ParsedAuthSession> {
    const cleanEmail = email.trim();
    const res = await apiClient.post<LoginResponseDto>('/api/auth/login', {
      email: cleanEmail,
      password,
    });

    const body = res.data;
    const rawUser = body?.data?.user;
    const rawTokens = body?.data?.tokens || {
      accessToken: body?.data?.accessToken || '',
      refreshToken: body?.data?.refreshToken || '',
    };

    if (!rawUser || !rawTokens.accessToken) {
      throw new Error(body?.message || 'Invalid authentication response from server.');
    }

    const rawRole = (rawUser.role || '').toLowerCase();
    const rawUserType = (
      rawUser.userType ||
      rawUser.user_type ||
      rawUser.role ||
      ''
    ).toLowerCase();

    const normalizedRole: UserRole = (rawRole as UserRole) || 'merchant';
    const normalizedUserType: UserRole =
      (rawUserType as UserRole) || normalizedRole;

    const isSuspended =
      rawUser.is_suspended === true ||
      (rawUser.status || '').toLowerCase() === 'suspended';
    const isDisabled =
      rawUser.is_active === false ||
      (rawUser.status || '').toLowerCase() === 'disabled';

    const user: AuthUser = {
      id: rawUser.id,
      firstName:
        rawUser.firstName ||
        rawUser.first_name ||
        rawUser.username ||
        cleanEmail.split('@')[0],
      lastName: rawUser.lastName || rawUser.last_name || '',
      email: rawUser.email || cleanEmail,
      username: rawUser.username,
      role: normalizedRole,
      userType: normalizedUserType,
      roles: Array.isArray(rawUser.roles) ? rawUser.roles : undefined,
      isEmailVerified:
        rawUser.isEmailVerified ?? rawUser.is_email_verified ?? false,
      merchantName:
        rawUser.merchantName ||
        rawUser.merchant_name ||
        (normalizedUserType === 'admin'
          ? 'BlacVolta Operations'
          : 'BlacVolta Merchant'),
      status: isSuspended
        ? 'suspended'
        : isDisabled
        ? 'disabled'
        : 'active',
    };

    return {
      user,
      tokens: {
        accessToken: rawTokens.accessToken,
        refreshToken: rawTokens.refreshToken || '',
      },
    };
  },

  /**
   * Refreshes access token via POST /api/auth/refresh-token
   */
  async refreshSession(refreshToken: string): Promise<AuthTokens> {
    const res = await apiClient.post('/api/auth/refresh-token', { refreshToken });
    const data = res.data?.data || res.data;
    const accessToken = data?.accessToken || data?.tokens?.accessToken;
    const nextRefreshToken =
      data?.refreshToken || data?.tokens?.refreshToken || refreshToken;

    if (!accessToken) {
      throw new Error('Session expired');
    }

    return {
      accessToken,
      refreshToken: nextRefreshToken,
    };
  },

  /**
   * Best-effort server token revocation on logout
   */
  async logout(refreshToken?: string | null): Promise<void> {
    try {
      await apiClient.post('/api/auth/logout', refreshToken ? { refreshToken } : {});
    } catch {
      // Backend may not implement /api/auth/logout; local SecureStore revocation still proceeds
    }
  },
};

