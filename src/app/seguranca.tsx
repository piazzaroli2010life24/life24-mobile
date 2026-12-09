import { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase/client";

const securityItems = [
  {
    icon: "🔑",
    title: "Alterar senha",
    description: "Atualize sua senha para manter sua conta protegida.",
    action: "Alterar senha",
    key: "senha",
  },
  {
    icon: "👆",
    title: "Biometria",
    description: "Use sua impressão digital ou reconhecimento facial para entrar.",
    action: "Configurar",
    status: "Desativada",
    key: "biometria",
  },
  {
    icon: "🛡️",
    title: "Autenticação em duas etapas",
    description: "Adicione uma etapa extra de verificação ao fazer login.",
    action: "Ativar",
    status: "Recomendada",
    key: "2fa",
  },
  {
    icon: "📱",
    title: "Dispositivos conectados",
    description: "Confira onde sua conta está conectada.",
    action: "Ver dispositivos",
    status: "2 dispositivos",
    key: "dispositivos",
  },
  {
    icon: "🔔",
    title: "Alertas de login",
    description: "Receba um aviso quando houver um novo acesso à sua conta.",
    action: "Gerenciar alertas",
    status: "Ativados",
    key: "alertas",
  },
  {
    icon: "📋",
    title: "Atividade de segurança",
    description: "Revise alterações recentes e acessos à sua conta.",
    action: "Ver atividade",
    key: "atividade",
  },
];

export default function SegurancaScreen() {
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function handleItem(key: string, title: string) {
    if (key === "senha") {
      setShowPasswordForm((value) => !value);
      return;
    }
    Alert.alert(title, "Esta opção ainda não faz nada — é só uma demonstração, igual na web.");
  }

  async function handleChangePassword() {
    setFormError(null);

    if (newPassword.length < 6) {
      setFormError("A nova senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError("As senhas não são iguais.");
      return;
    }

    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);

    if (error) {
      setFormError("Não foi possível alterar a senha. Tente novamente.");
      return;
    }

    setNewPassword("");
    setConfirmPassword("");
    setShowPasswordForm(false);
    Alert.alert("Senha alterada", "Sua senha foi atualizada com sucesso.");
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backButtonText}>← Voltar</Text>
      </Pressable>

      <Text style={styles.kicker}>Proteja sua conta</Text>
      <Text style={styles.title}>Segurança</Text>
      <Text style={styles.subtitle}>
        Gerencie suas opções de acesso, acompanhe dispositivos e revise a
        atividade de segurança da sua conta.
      </Text>

      <View style={styles.statusBox}>
        <Text style={styles.statusIcon}>✓</Text>
        <View style={styles.statusBody}>
          <Text style={styles.statusTitle}>Sua conta está protegida</Text>
          <Text style={styles.statusText}>
            Ative a autenticação em duas etapas para adicionar mais uma camada
            de proteção.
          </Text>
        </View>
        <Text style={styles.statusBadge}>Proteção básica</Text>
      </View>

      {securityItems.map((item) => (
        <View key={item.key} style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.cardIcon}>{item.icon}</Text>
            <View style={styles.cardBody}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                {item.status ? (
                  <Text style={styles.statusPill}>{item.status}</Text>
                ) : null}
              </View>
              <Text style={styles.cardDescription}>{item.description}</Text>
              <Pressable
                style={styles.actionButton}
                onPress={() => handleItem(item.key, item.title)}
              >
                <Text style={styles.actionButtonText}>{item.action}</Text>
              </Pressable>
            </View>
          </View>

          {item.key === "senha" && showPasswordForm ? (
            <View style={styles.passwordForm}>
              <Text style={styles.label}>Nova senha</Text>
              <TextInput
                style={styles.input}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Mínimo de 6 caracteres"
                placeholderTextColor="#71717A"
                secureTextEntry
                autoCapitalize="none"
              />
              <Text style={styles.label}>Confirmar nova senha</Text>
              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Repita a nova senha"
                placeholderTextColor="#71717A"
                secureTextEntry
                autoCapitalize="none"
              />
              {formError ? (
                <Text style={styles.formError}>{formError}</Text>
              ) : null}
              <Pressable
                style={[
                  styles.saveButton,
                  saving ? styles.buttonDisabled : null,
                ]}
                onPress={() => void handleChangePassword()}
                disabled={saving}
              >
                <Text style={styles.saveButtonText}>
                  {saving ? "Salvando..." : "Salvar nova senha"}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ))}

      <View style={styles.tipsBox}>
        <Text style={styles.tipsTitle}>Dicas para manter sua conta segura</Text>
        <Text style={styles.tipsText}>
          Use uma senha única, não compartilhe seus dados de acesso e desconfie
          de links que pedem sua senha.
        </Text>
      </View>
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
  statusBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "rgba(52, 211, 153, 0.06)",
    borderWidth: 1,
    borderColor: "rgba(52, 211, 153, 0.15)",
    borderRadius: 16,
    marginTop: 20,
    marginBottom: 16,
    padding: 20,
  },
  statusIcon: {
    color: "#34D399",
    fontSize: 24,
    fontWeight: "800",
  },
  statusBody: {
    flex: 1,
  },
  statusTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  statusText: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  statusBadge: {
    color: "#6EE7B7",
    fontSize: 12,
    fontWeight: "700",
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
  statusPill: {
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
  passwordForm: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
    marginTop: 16,
    paddingTop: 16,
  },
  label: {
    color: "#E4E4E7",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 12,
  },
  input: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    color: "#FFFFFF",
    fontSize: 15,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  formError: {
    color: "#FCA5A5",
    fontSize: 14,
    marginTop: 12,
  },
  saveButton: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  tipsBox: {
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginTop: 12,
    padding: 20,
  },
  tipsTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  tipsText: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
});
