import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase/client";

type Profile = {
  username: string | null;
  full_name: string | null;
  bio: string | null;
  website: string | null;
  avatar_url: string | null;
};

export default function PerfilScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notLoggedIn, setNotLoggedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [website, setWebsite] = useState("");

  const loadProfile = useCallback(async () => {
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setNotLoggedIn(true);
      return;
    }

    setUserEmail(user.email ?? null);

    const { data, error: queryError } = await supabase
      .from("profiles")
      .select("username, full_name, bio, website, avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    if (queryError) {
      setError("Não foi possível carregar o perfil. Tente novamente.");
      return;
    }

    const loaded = (data ?? null) as Profile | null;
    setProfile(loaded);
    setFullName(loaded?.full_name ?? "");
    setUsername(loaded?.username ?? "");
    setBio(loaded?.bio ?? "");
    setWebsite(loaded?.website ?? "");
  }, []);

  useEffect(() => {
    void loadProfile().finally(() => setLoading(false));
  }, [loadProfile]);

  async function handleSave() {
    setSaveError(null);
    setSaveSuccess(false);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSaveError("Sua sessão expirou. Entre novamente.");
      return;
    }

    setSaving(true);
    const { error: saveErr } = await supabase.from("profiles").upsert({
      id: user.id,
      full_name: fullName.trim() || null,
      username: username.trim() || null,
      bio: bio.trim() || null,
      website: website.trim() || null,
    });

    setSaving(false);

    if (saveErr) {
      setSaveError("Não foi possível salvar. Tente novamente.");
      return;
    }

    setSaveSuccess(true);
    setEditing(false);
    await loadProfile();
  }

  function openWebsite() {
    if (!profile?.website) return;
    const url = profile.website.startsWith("http")
      ? profile.website
      : `https://${profile.website}`;
    void Linking.openURL(url);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.centerText}>Carregando o perfil...</Text>
      </View>
    );
  }

  if (notLoggedIn) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerTitle}>Entre na sua conta</Text>
        <Text style={styles.centerText}>
          Você precisa estar logado para ver o seu perfil.
        </Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryButtonText}>Ir para o login</Text>
        </Pressable>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerText}>{error}</Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => void loadProfile()}
        >
          <Text style={styles.primaryButtonText}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }

  const nome =
    profile?.full_name || profile?.username || userEmail || "Seu perfil";

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.banner} />
        <View style={styles.cardBody}>
          <View style={styles.avatarRow}>
            {profile?.avatar_url ? (
              <Image
                source={{ uri: profile.avatar_url }}
                style={styles.avatar}
                contentFit="cover"
                transition={200}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>
                  {nome.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <Pressable
              style={styles.editButton}
              onPress={() => {
                setSaveSuccess(false);
                setEditing((value) => !value);
              }}
            >
              <Text style={styles.editButtonText}>
                {editing ? "Cancelar" : "Editar perfil"}
              </Text>
            </Pressable>
          </View>

          {editing ? (
            <View style={styles.form}>
              <Text style={styles.label}>Nome completo</Text>
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Seu nome"
                placeholderTextColor="#71717A"
              />
              <Text style={styles.label}>Nome de usuário</Text>
              <TextInput
                style={styles.input}
                value={username}
                onChangeText={setUsername}
                placeholder="usuario"
                placeholderTextColor="#71717A"
                autoCapitalize="none"
              />
              <Text style={styles.label}>Biografia</Text>
              <TextInput
                style={[styles.input, styles.inputMultiline]}
                value={bio}
                onChangeText={setBio}
                placeholder="Conte um pouco sobre você"
                placeholderTextColor="#71717A"
                multiline
                numberOfLines={4}
              />
              <Text style={styles.label}>Site</Text>
              <TextInput
                style={styles.input}
                value={website}
                onChangeText={setWebsite}
                placeholder="seusite.com"
                placeholderTextColor="#71717A"
                autoCapitalize="none"
              />
              <Text style={styles.formNote}>
                A troca da foto de perfil ainda não está no app — ela continua
                disponível na web.
              </Text>
              {saveError ? (
                <Text style={styles.saveError}>{saveError}</Text>
              ) : null}
              <Pressable
                style={[
                  styles.primaryButton,
                  saving ? styles.buttonDisabled : null,
                ]}
                onPress={() => void handleSave()}
                disabled={saving}
              >
                <Text style={styles.primaryButtonText}>
                  {saving ? "Salvando..." : "Salvar alterações"}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View>
              {saveSuccess ? (
                <Text style={styles.saveSuccess}>
                  Perfil atualizado com sucesso.
                </Text>
              ) : null}
              <Text style={styles.name}>{nome}</Text>
              {profile?.username ? (
                <Text style={styles.username}>@{profile.username}</Text>
              ) : null}
              <View style={styles.aboutSection}>
                <Text style={styles.aboutTitle}>Sobre mim</Text>
                <Text style={styles.aboutText}>
                  {profile?.bio || "Você ainda não adicionou uma biografia."}
                </Text>
                {profile?.website ? (
                  <Pressable onPress={openWebsite}>
                    <Text style={styles.website}>{profile.website}</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          )}
        </View>
      </View>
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
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#09090f",
    paddingHorizontal: 24,
  },
  centerTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  centerText: {
    color: "#A1A1AA",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  card: {
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 24,
    overflow: "hidden",
  },
  banner: {
    height: 144,
    backgroundColor: "#7C3AED",
  },
  cardBody: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  avatarRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: -56,
  },
  avatar: {
    height: 112,
    width: 112,
    borderRadius: 56,
    borderWidth: 4,
    borderColor: "#11111a",
    backgroundColor: "#1B1B26",
  },
  avatarPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    height: 112,
    width: 112,
    borderRadius: 56,
    borderWidth: 4,
    borderColor: "#11111a",
    backgroundColor: "rgba(139, 92, 246, 0.2)",
  },
  avatarInitial: {
    color: "#DDD6FE",
    fontSize: 40,
    fontWeight: "800",
  },
  editButton: {
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  editButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  name: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
    marginTop: 20,
  },
  username: {
    color: "#A1A1AA",
    fontSize: 14,
    marginTop: 4,
  },
  aboutSection: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
    marginTop: 28,
    paddingTop: 24,
  },
  aboutTitle: {
    color: "#A1A1AA",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  aboutText: {
    color: "#E4E4E7",
    fontSize: 14,
    lineHeight: 24,
    marginTop: 12,
  },
  website: {
    color: "#C4B5FD",
    fontSize: 14,
    marginTop: 16,
    textDecorationLine: "underline",
  },
  form: {
    marginTop: 24,
  },
  label: {
    color: "#E4E4E7",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 16,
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
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: "top",
  },
  formNote: {
    color: "#71717A",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 16,
  },
  saveError: {
    color: "#FCA5A5",
    fontSize: 14,
    marginTop: 12,
  },
  saveSuccess: {
    color: "#86EFAC",
    fontSize: 14,
    marginTop: 20,
  },
  primaryButton: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
