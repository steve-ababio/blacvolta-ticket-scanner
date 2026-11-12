export type AppEnvironment = 'development' | 'staging' | 'production';

export interface EnvConfig {
  appEnv: AppEnvironment;
  apiBaseUrl: string;
  apiTimeoutMs: number;
  supportEmail: string;
  supportUrl: string;
  enableDevMocks: boolean;
  appVersion: string;
}

const rawEnv = (process.env.EXPO_PUBLIC_APP_ENV || 'production').toLowerCase();
const appEnv: AppEnvironment =
  rawEnv === 'development' || rawEnv === 'staging' ? rawEnv : 'production';

export const ENV: EnvConfig = {
  appEnv,
  apiBaseUrl: (
    process.env.EXPO_PUBLIC_API_BASE_URL || 'https://api.blacvolta.com'
  ).replace(/\/+$/, ''),
  apiTimeoutMs: Number(process.env.EXPO_PUBLIC_API_TIMEOUT_MS) || 20000,
  supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL || 'support@blacvolta.com',
  supportUrl: process.env.EXPO_PUBLIC_SUPPORT_URL || 'https://blacvolta.com/contact',
  // Mocks are strictly disabled in production paths
  enableDevMocks:
    appEnv === 'development' &&
    process.env.EXPO_PUBLIC_ENABLE_DEV_MOCKS === 'true',
  appVersion: '1.0.0',
};

