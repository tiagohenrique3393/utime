import {
  BarlowSemiCondensed_300Light,
  BarlowSemiCondensed_500Medium,
  BarlowSemiCondensed_700Bold,
} from '@expo-google-fonts/barlow-semi-condensed';
import { Manrope_300Light, Manrope_400Regular, Manrope_500Medium } from '@expo-google-fonts/manrope';
import {
  Montserrat_600SemiBold,
  Montserrat_800ExtraBold,
} from '@expo-google-fonts/montserrat';
import { DefaultTheme, Stack, ThemeProvider, router, usePathname } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { BootNotice } from '@/components/boot-notice';
import { EvolutionHost } from '@/components/evolution-host';
import { SmartCheckinHost } from '@/components/smart-checkin-host';
import { TestDatabaseLabel } from '@/components/test-database-label';
import { colors } from '@/constants/theme';
import { applySessionOwner, flushPendingLegalConsent, getSessionUserId } from '@/lib/accounts';
import { noteHumanActivity } from '@/lib/next-habit-entry';
import { areDevPreviewsAllowed, isDevPreviewPath } from '@/lib/dev-preview';
import { isPrivatePath } from '@/lib/private-paths';
import { notePasswordRecovery, prepareAuth } from '@/lib/session';
import { supabase, usesTestDatabase } from '../../utils/supabase';

SplashScreen.preventAutoHideAsync();
void SystemUI.setBackgroundColorAsync(colors.background);

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.background,
    text: colors.ivory,
    border: colors.line,
    primary: colors.gold,
  },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({
    BarlowSemiCondensed_300Light,
    BarlowSemiCondensed_500Medium,
    BarlowSemiCondensed_700Bold,
    Manrope_300Light,
    Manrope_400Regular,
    Manrope_500Medium,
    Montserrat_600SemiBold,
    Montserrat_800ExtraBold,
  });
  const [authReady, setAuthReady] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (loaded || error) {
      SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  useEffect(() => {
    let active = true;
    prepareAuth().finally(() => {
      if (active) {
        setAuthReady(true);
      }
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        notePasswordRecovery();
      }
      if (event === 'INITIAL_SESSION') {
        return;
      }
      // TOKEN_REFRESHED / USER_UPDATED mantêm a mesma conta; SIGNED_OUT limpa.
      // Evita aplicar null em eventos transitórios sem sessão.
      if (event === 'SIGNED_OUT') {
        applySessionOwner(null);
        return;
      }
      if (session?.user.id) {
        applySessionOwner(session.user.id);
        void flushPendingLegalConsent();
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady) {
      return;
    }
    if (isDevPreviewPath(pathname) && !areDevPreviewsAllowed()) {
      router.replace('/');
      return;
    }
    if (isPrivatePath(pathname) && getSessionUserId() === null) {
      router.replace('/');
    }
  }, [authReady, pathname]);

  if (!loaded && !error) {
    return null;
  }
  if (!authReady) {
    return <BootNotice />;
  }

  return (
    <ThemeProvider value={theme}>
      <View
        style={{ flex: 1 }}
        onStartShouldSetResponderCapture={() => {
          const userId = getSessionUserId();
          if (userId) {
            noteHumanActivity(userId);
          }
          return false;
        }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'fade',
          }}
        />
      </View>
      <SmartCheckinHost />
      <EvolutionHost />
      {usesTestDatabase ? <TestDatabaseLabel /> : null}
    </ThemeProvider>
  );
}
