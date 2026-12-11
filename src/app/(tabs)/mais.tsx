import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase/client";

type Item = {
  icon: string;
  title: string;
  description: string;
  route?: string;
};

const items: Item[] = [
  {
    icon: "👤",
    title: "Perfil",
    description: "Sua conta e suas publicações.",
    route: "/(tabs)/perfil",
  },
  {
    icon: "🔎",
    title: "Explorar",
    description: "Descubra pessoas, comunidades e momentos.",
    route: "/(tabs)/explore",
  },
  {
    icon: "🎮",
    title: "Jogos",
    description: "Jogos para jogar com a comunidade.",
    route: "/(tabs)/jogos",
  },
  {
    icon: "💬",
    title: "Chat",
    description: "Suas conversas.",
    route: "/(tabs)/chat",
  },
  {
    icon: "🧑‍🤝‍🧑",
    title: "Amigos",
    description: "Pessoas que você segue e que seguem você.",
    route: "/(tabs)/amigos",
  },
  {
    icon: "⭕",
    title: "Stories",
    description: "Momentos que somem em 24 horas.",
    route: "/(tabs)/stories",
  },
  {
    icon: "🔔",
    title: "Avisos",
    description: "Notificações da sua conta.",
    route: "/(tabs)/notificacoes",
  },
  {
    icon: "🛍️",
    title: "Marketplace",
    description: "Anúncios e ofertas da comunidade.",
    route: "/marketplace",
  },
  {
    icon: "🤖",
    title: "Grupo de IA",
    description: "Ferramentas de inteligência artificial.",
    route: "/grupo-ia",
  },
  {
    icon: "⚙️",
    title: "Configurações",
    description: "Preferências da sua conta.",
    route: "/configuracoes",
  },
  {
    icon: "🔒",
    title: "Segurança",
    description: "Senha, acessos e proteção da conta.",
    route: "/seguranca",
  },
];

export default function MaisScreen() {
  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  function confirmSignOut() {
    Alert.alert("Sair da conta?", "Você vai precisar entrar novamente.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: () => void handleSignOut() },
    ]);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Mais</Text>
      <Text style={styles.subtitle}>Outras partes da rede social</Text>

      {items.map((item) => (
        <Pressable
          key={item.title}
          style={styles.card}
          onPress={() => item.route && router.push(item.route as never)}
        >
          <Text style={styles.icon}>{item.icon}</Text>
          <View style={styles.cardBody}>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardDescription}>{item.description}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ))}

      <Pressable style={styles.signOutButton} onPress={confirmSignOut}>
        <Text style={styles.signOutButtonText}>Sair da conta</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090f",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 32,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
  },
  subtitle: {
    color: "#A1A1AA",
    fontSize: 14,
    marginTop: 4,
    marginBottom: 20,
  },
  card: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginBottom: 12,
    padding: 16,
  },
  icon: {
    fontSize: 24,
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  cardDescription: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  chevron: {
    color: "#71717A",
    fontSize: 22,
    fontWeight: "700",
  },
  signOutButton: {
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.4)",
    borderRadius: 12,
    marginTop: 12,
    paddingVertical: 12,
  },
  signOutButtonText: {
    color: "#FCA5A5",
    fontSize: 14,
    fontWeight: "700",
  },
});
