import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { AuthUser } from '@/domain/models';
import { AuthService } from '@/services/authService';
import { onSessionInvalidated } from '@/services/apiClient';
import { CredentialStorage } from '@/storage/secureStorage';

export interface LoginOutcome {
  success: boolean;
  errorType?: 'invalid_credentials' | 'account_disabled' | 'unauthorized_role' | 'network';
  message?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isRestoring: boolean;
  sessionAlert: string | null;
  clearSessionAlert: () => void;
  login: (email: string, password: string) => Promise<LoginOutcome>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const PERMITTED_ROLES = ['admin', 'merchant', 'staff'];

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [sessionAlert, setSessionAlert] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onSessionInvalidated((reason) => {
      setUser(null);
      setSessionAlert(
        reason === 'revoked'
          ? 'Your account access has been suspended or revoked. Please contact BlacVolta support.'
          : 'Your session has expired. Please sign in again to continue verifying tickets.'
      );
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let mounted = true;
    async function restoreSession() {
      try {
        const [storedUser, refreshToken] = await Promise.all([
          CredentialStorage.getUser(),
          CredentialStorage.getRefreshToken(),
        ]);

        if (storedUser && refreshToken) {
          try {
            const refreshedTokens = await AuthService.refreshSession(refreshToken);
            await CredentialStorage.saveTokens(refreshedTokens);
            if (mounted) {
              setUser({
                ...storedUser,
                userType: storedUser.userType || storedUser.role || 'merchant',
              });
            }
          } catch {
            // If token refresh fails due to 401/expired, clear session cleanly
            await CredentialStorage.clearSession();
            if (mounted) {
              setUser(null);
            }
          }
        }
      } catch {
        if (mounted) {
          setUser(null);
        }
      } finally {
        if (mounted) {
          setIsRestoring(false);
        }
      }
    }

    restoreSession();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<LoginOutcome> => {
      setSessionAlert(null);
      try {
        const session = await AuthService.login(email, password);
        const { user: signedInUser, tokens } = session;

        if (
          signedInUser.status === 'suspended' ||
          signedInUser.status === 'disabled'
        ) {
          return {
            success: false,
            errorType: 'account_disabled',
            message:
              'This account is currently disabled or suspended. Please contact your event organiser or BlacVolta support.',
          };
        }

        const userTypeLower = (signedInUser.userType || '').toLowerCase();
        const roleLower = (signedInUser.role || '').toLowerCase();
        const hasPermittedRoleArray = Array.isArray(signedInUser.roles)
          ? signedInUser.roles.some((r) =>
              PERMITTED_ROLES.some((perm) => r.toLowerCase().includes(perm))
            )
          : false;

        if (
          !PERMITTED_ROLES.includes(userTypeLower) &&
          !PERMITTED_ROLES.includes(roleLower) &&
          !hasPermittedRoleArray
        ) {
          return {
            success: false,
            errorType: 'unauthorized_role',
            message:
              'Access unavailable: Only authorised ticket merchants, gate staff, and administrators can use this app.',
          };
        }

        await Promise.all([
          CredentialStorage.saveTokens(tokens),
          CredentialStorage.saveUser(signedInUser),
        ]);

        setUser(signedInUser);
        return { success: true };
      } catch (err: unknown) {
        const axiosLike = err as {
          code?: string;
          response?: {
            status?: number;
            data?: { message?: string; error?: string };
          };
        };

        const status = axiosLike?.response?.status;
        const serverMsg = String(
          axiosLike?.response?.data?.message ||
            axiosLike?.response?.data?.error ||
            ''
        ).toLowerCase();

        if (
          status === 403 ||
          serverMsg.includes('suspend') ||
          serverMsg.includes('disable')
        ) {
          return {
            success: false,
            errorType: 'account_disabled',
            message:
              'Your account is disabled, suspended, or not authorised for gate check-in. Please contact BlacVolta support.',
          };
        }

        if (status === 401 || status === 400 || status === 404) {
          // Requirement 3 (Journey A.5): Show a helpful message without revealing whether an account exists
          return {
            success: false,
            errorType: 'invalid_credentials',
            message:
              'Invalid email or password. Please check your credentials and try again.',
          };
        }

        return {
          success: false,
          errorType: 'network',
          message:
            'Unable to connect to the BlacVolta authentication service. Please check your internet connection and try again.',
        };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    const refreshToken = await CredentialStorage.getRefreshToken();
    await CredentialStorage.clearSession();
    setUser(null);
    await AuthService.logout(refreshToken);
  }, []);

  const clearSessionAlert = useCallback(() => {
    setSessionAlert(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isRestoring,
        sessionAlert,
        clearSessionAlert,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

