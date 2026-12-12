import { useCallback, useEffect, useState } from 'react';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as MetaWearables from '@chrisgocode/expo-meta-wearables-dat';
import { registerGlobals } from '@livekit/react-native';

// O LiveKit precisa dos "globals" do WebRTC registrados antes de usar.
registerGlobals();

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import {
  MetaWearablesProvider,
  useMetaWearablesContext,
} from '@/hooks/MetaWearablesContext';

// Previne a splash screen de sumir automaticamente
void SplashScreen.preventAutoHideAsync();

const SDK_TIMEOUT_MS = 15000;

function AppContent() {
  const colorScheme = useColorScheme();
  const { isReady, setIsReady, sdkError, setSdkError } =
    useMetaWearablesContext();
  // O app pode abrir mesmo se o SDK dos óculos falhar.
  // Antes, a navegação só aparecia quando isReady virava true,
  // então um configure() que travava ou falhava deixava o app
  // preso na splash para sempre.
  const [bootFinished, setBootFinished] = useState(false);

  const configureSdk = useCallback(async () => {
    setBootFinished(false);
    setSdkError(null);
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      console.log('Tentando configurar o SDK Meta Wearables...');

      if (typeof MetaWearables.configure !== 'function') {
        throw new Error(
          "Método 'configure' não disponível no SDK Meta Wearables.",
        );
      }

      await Promise.race([
        MetaWearables.configure(),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => {
            reject(
              new Error(
                'Tempo esgotado ao configurar o SDK Meta Wearables (15s). Verifique se o app Meta AI está instalado, o Bluetooth está ligado e os óculos estão pareados.',
              ),
            );
          }, SDK_TIMEOUT_MS);
        }),
      ]);

      console.log('SDK Meta Wearables configurado com sucesso.');
      setIsReady(true);
    } catch (error) {
      console.error('Erro ao configurar:', error);
      setIsReady(false);
      setSdkError(
        error instanceof Error
          ? error.message
          : 'Não foi possível conectar aos óculos Meta.',
      );
    } finally {
      if (timeoutId !== undefined) {
        clearTimeout(timeoutId);
      }
      setBootFinished(true);
      await SplashScreen.hideAsync().catch(() => {});
    }
  }, [setIsReady, setSdkError]);

  useEffect(() => {
    void configureSdk();
  }, [configureSdk]);

  if (!bootFinished) {
    return <AnimatedSplashOverlay />;
  }

  return (
    <View style={styles.root}>
      {!isReady && sdkError ? (
        <View style={styles.glassesWarning}>
          <Text style={styles.glassesWarningText}>
            Óculos Meta não conectado: {sdkError}
          </Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => void configureSdk()}
            accessibilityRole="button"
            accessibilityLabel="Tentar conectar os óculos novamente"
          >
            <Text style={styles.retryButtonText}>Tentar novamente</Text>
          </Pressable>
        </View>
      ) : null}
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="fotos" />
          <Stack.Screen name="signup" />
          <Stack.Screen name="ao-vivo" />
          <Stack.Screen name="oculos" />
          <Stack.Screen name="teste-ponte" />
          <Stack.Screen name="(tabs)" />
        </Stack>
      </ThemeProvider>
    </View>
  );
}

export default function RootLayout() {
  return (
    <MetaWearablesProvider>
      <AppContent />
    </MetaWearablesProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  glassesWarning: {
    backgroundColor: '#3A2A00',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  glassesWarningText: {
    color: '#FFD479',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  retryButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#7257FF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
