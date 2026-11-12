import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { AuthTokens, AuthUser, VerificationHistoryItem } from '@/domain/models';

const KEYS = {
  ACCESS_TOKEN: 'bv_secure_access_token',
  REFRESH_TOKEN: 'bv_secure_refresh_token',
  AUTH_USER: 'bv_secure_auth_user',
  DEVICE_ID: 'bv_secure_device_id',
  VERIFICATION_HISTORY: 'bv_verification_history_v1',
};

const isWeb = Platform.OS === 'web';

async function setSecureItem(key: string, value: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

async function getSecureItem(key: string): Promise<string | null> {
  if (isWeb) {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteSecureItem(key: string): Promise<void> {
  if (isWeb) {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const CredentialStorage = {
  async saveTokens(tokens: AuthTokens): Promise<void> {
    await Promise.all([
      setSecureItem(KEYS.ACCESS_TOKEN, tokens.accessToken),
      setSecureItem(KEYS.REFRESH_TOKEN, tokens.refreshToken),
    ]);
  },

  async getAccessToken(): Promise<string | null> {
    return getSecureItem(KEYS.ACCESS_TOKEN);
  },

  async getRefreshToken(): Promise<string | null> {
    return getSecureItem(KEYS.REFRESH_TOKEN);
  },

  async saveUser(user: AuthUser): Promise<void> {
    await setSecureItem(KEYS.AUTH_USER, JSON.stringify(user));
  },

  async getUser(): Promise<AuthUser | null> {
    const raw = await getSecureItem(KEYS.AUTH_USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  },

  async clearSession(): Promise<void> {
    await Promise.all([
      deleteSecureItem(KEYS.ACCESS_TOKEN),
      deleteSecureItem(KEYS.REFRESH_TOKEN),
      deleteSecureItem(KEYS.AUTH_USER),
    ]);
  },

  async getOrCreateDeviceId(): Promise<string> {
    const existing = await getSecureItem(KEYS.DEVICE_ID);
    if (existing) return existing;
    const generated = `bv-${Platform.OS}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    await setSecureItem(KEYS.DEVICE_ID, generated);
    return generated;
  },
};

const MAX_HISTORY_ITEMS = 100;

export const AuditHistoryStorage = {
  async getHistoryForEvent(eventId: number): Promise<VerificationHistoryItem[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.VERIFICATION_HISTORY);
      if (!raw) return [];
      const all = JSON.parse(raw) as VerificationHistoryItem[];
      return all.filter((item) => Number(item.eventId) === Number(eventId));
    } catch {
      return [];
    }
  },

  async getAllHistory(): Promise<VerificationHistoryItem[]> {
    try {
      const raw = await AsyncStorage.getItem(KEYS.VERIFICATION_HISTORY);
      if (!raw) return [];
      return JSON.parse(raw) as VerificationHistoryItem[];
    } catch {
      return [];
    }
  },

  async appendHistoryItem(item: VerificationHistoryItem): Promise<void> {
    try {
      const existing = await this.getAllHistory();
      const updated = [item, ...existing.filter((x) => x.id !== item.id)].slice(
        0,
        MAX_HISTORY_ITEMS
      );
      await AsyncStorage.setItem(
        KEYS.VERIFICATION_HISTORY,
        JSON.stringify(updated)
      );
    } catch {
      // Non-fatal storage error
    }
  },

  async clearHistory(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.VERIFICATION_HISTORY);
  },
};

