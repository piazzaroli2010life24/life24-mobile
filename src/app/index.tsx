import { useEffect, useState } from "react";
import { router } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase/client";

export default function HomeScreen() {
  // Se já existe sessão salva, entra direto sem pedir login de novo.
  // Isso também quebra o ciclo de voltar do app Meta AI (registro dos
  // óculos) e cair nesta tela tendo que digitar a senha outra vez.
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let cancelled = false;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (cancelled) return;
        if (data.session) {
          router.replace("/(tabs)");
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => {
        if (!cancelled) setCheckingSession(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (checkingSession) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <ActivityIndicator size="large" color="#7257FF" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>24</Text>
        </View>

        <Text style={styles.brand}>LIFE24H</Text>

        <Text style={styles.title}>
          Sua vida,{"\n"}em conexão.
        </Text>

        <Text style={styles.description}>
          Compartilhe momentos, acompanhe quem importa e faça parte de uma
          comunidade conectada a qualquer hora.
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/signup")}
          accessibilityRole="button"
          accessibilityLabel="Criar minha conta"
        >
          <Text style={styles.primaryButtonText}>Criar minha conta</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push("/login")}
          accessibilityRole="button"
          accessibilityLabel="Já tenho uma conta"
        >
          <Text style={styles.secondaryButtonText}>Já tenho uma conta</Text>
        </Pressable>

        <Text style={styles.footer}>
          Conecte-se com a vida. 24 horas por dia.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0B1020",
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  logo: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: "#7257FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  logoText: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "900",
  },
  brand: {
    color: "#A99BFF",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 5,
    marginBottom: 36,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 42,
    lineHeight: 49,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 18,
  },
  description: {
    color: "#B8BED0",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    marginBottom: 38,
  },
  primaryButton: {
    width: "100%",
    backgroundColor: "#7257FF",
    paddingVertical: 17,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 12,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    width: "100%",
    borderColor: "#414863",
    borderWidth: 1,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  footer: {
    color: "#8189A3",
    fontSize: 12,
    textAlign: "center",
    marginTop: 34,
  },
});
