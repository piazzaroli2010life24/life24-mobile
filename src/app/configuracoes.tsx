import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

const settings = [
  {
    icon: "👤",
    title: "Informações pessoais",
    description: "Edite seu nome, e-mail e outros dados da conta.",
    action: "Editar informações",
  },
  {
    icon: "🔔",
    title: "Notificações",
    description: "Escolha quais avisos deseja receber.",
    action: "Gerenciar notificações",
  },
  {
    icon: "🎨",
    title: "Aparência",
    description: "Personalize o tema e a exibição da plataforma.",
    action: "Personalizar",
    status: "Tema escuro",
  },
  {
    icon: "🌐",
    title: "Idioma e região",
    description: "Defina o idioma e as preferências regionais.",
    action: "Alterar preferências",
    status: "Português (Brasil)",
  },
  {
    icon: "🔒",
    title: "Privacidade",
    description: "Controle quem pode ver suas informações e publicações.",
    action: "Gerenciar privacidade",
  },
  {
    icon: "♿",
    title: "Acessibilidade",
    description: "Ajuste opções para uma experiência mais confortável.",
    action: "Ajustar opções",
  },
];

export default function ConfiguracoesScreen() {
  function showSoon(title: string) {
    Alert.alert(title, "Esta opção ainda não faz nada — é só uma demonstração, igual na web.");
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backButtonText}>← Voltar</Text>
      </Pressable>

      <Text style={styles.kicker}>Personalize sua experiência</Text>
      <Text style={styles.title}>Configurações</Text>
      <Text style={styles.subtitle}>
        Gerencie suas preferências de conta e adapte a plataforma ao seu jeito.
      </Text>

      <View style={styles.hero}>
        <View style={styles.heroText}>
          <Text style={styles.heroKicker}>Sua conta</Text>
          <Text style={styles.heroTitle}>Preferências pessoais</Text>
          <Text style={styles.heroDescription}>
            As alterações feitas aqui são apenas uma demonstração visual.
          </Text>
        </View>
        <Text style={styles.heroIcon}>⚙️</Text>
      </View>

      {settings.map((setting) => (
        <View key={setting.title} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.cardIcon}>{setting.icon}</Text>
            <View style={styles.cardBody}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>{setting.title}</Text>
                {setting.status ? (
                  <Text style={styles.status}>{setting.status}</Text>
                ) : null}
              </View>
              <Text style={styles.cardDescription}>{setting.description}</Text>
              <Pressable
                style={styles.actionButton}
                onPress={() => showSoon(setting.title)}
              >
                <Text style={styles.actionButtonText}>{setting.action}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0d12",
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 32,
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  backButtonText: {
    color: "#C4B5FD",
    fontSize: 14,
    fontWeight: "600",
  },
  kicker: {
    color: "#C4B5FD",
    fontSize: 14,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 4,
  },
  subtitle: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  hero: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    backgroundColor: "#1E1033",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginTop: 20,
    marginBottom: 16,
    padding: 20,
  },
  heroText: {
    flex: 1,
  },
  heroKicker: {
    color: "#C4B5FD",
    fontSize: 13,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 4,
  },
  heroDescription: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  heroIcon: {
    fontSize: 32,
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.035)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginBottom: 12,
    padding: 20,
  },
  cardTop: {
    flexDirection: "row",
    gap: 16,
  },
  cardIcon: {
    fontSize: 22,
  },
  cardBody: {
    flex: 1,
  },
  cardTitleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  status: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 999,
    color: "#D4D4D8",
    fontSize: 11,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cardDescription: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  actionButton: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(139, 92, 246, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(139, 92, 246, 0.2)",
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  actionButtonText: {
    color: "#DDD6FE",
    fontSize: 14,
    fontWeight: "600",
  },
});
