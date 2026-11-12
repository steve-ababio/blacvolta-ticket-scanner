import React, { useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { COLORS } from '@/theme/colors';

export default function ProtectedAppLayout() {
  const { isAuthenticated, isRestoring } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isRestoring && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isAuthenticated, isRestoring, router]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      <Stack.Screen name="events/index" />
      <Stack.Screen name="events/[id]/index" />
      <Stack.Screen
        name="events/[id]/scan"
        options={{ animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="events/[id]/manual-entry"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="events/[id]/result"
        options={{ animation: 'fade' }}
      />
      <Stack.Screen
        name="events/[id]/history"
        options={{ animation: 'slide_from_right' }}
      />
      <Stack.Screen
        name="profile"
        options={{ animation: 'slide_from_right' }}
      />
    </Stack>
  );
}

