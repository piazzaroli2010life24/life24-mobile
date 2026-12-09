import { useEffect } from "react";
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useColorScheme } from "react-native";
import * as MetaWearables from "expo-meta-wearables-dat";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import {
  MetaWearablesProvider,
  useMetaWearablesContext,
} from "@/hooks/MetaWearablesContext";

// Previne a splash screen de sumir automaticamente
void SplashScreen.preventAutoHideAsync();

function AppContent() {
  const colorScheme = useColorScheme();
  // Agora usamos o isReady para controlar a renderização
  const { isReady, setIsReady } = useMetaWearablesContext();

  useEffect(() => {
    let isMounted = true;

    async function configureSdk() {
      try {
        console.log("Tentando configurar o SDK Meta Wearables...");

        if (typeof MetaWearables.configure === "function") {
          await MetaWearables.configure();
          console.log("SDK Meta Wearables configurado com sucesso.");
          
          if (isMounted) {
            setIsReady(true);
            // Só oculta a splash screen quando realmente estiver pronto
            await SplashScreen.hideAsync();
          }
        } else {
          console.warn("Método 'configure' não disponível.");
        }
      } catch (error) {
        console.error("Erro ao configurar:", error);
        // Mesmo com erro, você pode precisar ocultar a splash e mostrar a tela de erro
        await SplashScreen.hideAsync();
      }
    }

    void configureSdk();

    return () => { isMounted = false; };
  }, [setIsReady]);

  // SE NÃO ESTIVER PRONTO, NÃO RENDERIZA A NAVEGAÇÃO
  if (!isReady) {
    return <AnimatedSplashOverlay />;
  }

  // SÓ RENDERIZA QUANDO isReady FOR TRUE
  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <MetaWearablesProvider>
      <AppContent />
    </MetaWearablesProvider>
  );
}
