import React, { useEffect } from 'react';
import { Platform, Text, TextInput } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  Poppins_300Light,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from '@expo-google-fonts/poppins';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '@/context/AuthContext';
import { EventVerificationProvider } from '@/context/EventVerificationContext';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Ensure Poppins is the global fallback font on all Text and TextInput elements
const AnyText = Text as unknown as {
  defaultProps?: { style?: unknown };
};
AnyText.defaultProps = AnyText.defaultProps || {};
AnyText.defaultProps.style = [
  { fontFamily: FONTS.regular },
  AnyText.defaultProps.style,
];

const AnyTextInput = TextInput as unknown as {
  defaultProps?: { style?: unknown };
};
AnyTextInput.defaultProps = AnyTextInput.defaultProps || {};
AnyTextInput.defaultProps.style = [
  { fontFamily: FONTS.regular },
  AnyTextInput.defaultProps.style,
];

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_300Light,
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    ...Ionicons.font,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }

    // Register PWA service worker on web in production or when supported
    if (Platform.OS === 'web' && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('/sw.js')
          .then((reg) => {
            if (__DEV__) {
              console.log('[PWA] Service Worker registered with scope:', reg.scope);
            }
          })
          .catch((err) => {
            console.warn('[PWA] Service Worker registration failed:', err);
          });
      });
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <EventVerificationProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: COLORS.background },
              animation: 'fade_from_bottom',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            <Stack.Screen name="(app)" />
          </Stack>
        </EventVerificationProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
