import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase/client";

type Community = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
};

export default function ComunidadesScreen() {
  const [communities, setCommunities] = useState<Community[]>([]);
  const [membershipIds, setMembershipIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notLoggedIn, setNotLoggedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [membershipError, setMembershipError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const loadCommunities = useCallback(async () => {
    setError(null);
    setMembershipError(false);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setNotLoggedIn(true);
      return;
    }

    const { data, error: queryError } = await supabase
      .from("communities")
      .select("id, name, description, created_at")
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(
        "Não foi possível carregar as comunidades. Confira se as tabelas e políticas do Supabase estão configuradas.",
      );
      return;
    }

    setCommunities((data ?? []) as Community[]);

    const { data: memberships, error: membershipsError } = await supabase
      .from("community_members")
      .select("community_id")
      .eq("user_id", user.id);

    if (membershipsError) {
      setMembershipError(true);
      return;
    }

    setMembershipIds(
      new Set(
        (memberships ?? []).map(
          (membership: { community_id: string }) => membership.community_id,
        ),
      ),
    );
  }, []);

  useEffect(() => {
    void loadCommunities().finally(() => setLoading(false));
  }, [loadCommunities]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadCommunities();
    setRefreshing(false);
  }

  async function toggleMembership(communityId: string) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("Entre novamente para participar.");
      return;
    }

    const isMember = membershipIds.has(communityId);
    setBusyId(communityId);

    if (isMember) {
      const { error } = await supabase
        .from("community_members")
        .delete()
        .eq("community_id", communityId)
        .eq("user_id", user.id);
      setBusyId(null);
      if (error) {
        setError("Não foi possível atualizar sua participação. Tente novamente.");
        return;
      }
      setMembershipIds((prev) => {
        const next = new Set(prev);
        next.delete(communityId);
        return next;
      });
    } else {
      const { error } = await supabase.from("community_members").insert({
        community_id: communityId,
        user_id: user.id,
      });
      setBusyId(null);
      if (error) {
        setError("Não foi possível atualizar sua participação. Tente novamente.");
        return;
      }
      setMembershipIds((prev) => new Set(prev).add(communityId));
    }
  }

  async function handleCreate() {
    setCreateError(null);
    const nomeFinal = nome.trim();

    if (!nomeFinal) {
      setCreateError("Informe o nome da comunidade.");
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setCreateError("Sua sessão expirou. Entre novamente para continuar.");
      return;
    }

    setCreating(true);
    const { data, error: insertError } = await supabase
      .from("communities")
      .insert({
        name: nomeFinal,
        description: descricao.trim() || null,
        created_by: user.id,
      })
      .select("id")
      .single();
    setCreating(false);

    if (insertError || !data) {
      setCreateError("Não foi possível criar a comunidade. Tente novamente.");
      return;
    }

    const { error: memberError } = await supabase
      .from("community_members")
      .insert({ community_id: data.id, user_id: user.id });

    if (memberError) {
      setCreateError(
        "A comunidade foi criada, mas não foi possível registrar sua participação.",
      );
    }

    setNome("");
    setDescricao("");
    setShowCreate(false);
    await loadCommunities();
  }

  const header = (
    <View>
      <View style={styles.hero}>
        <Text style={styles.heroTitle}>Comunidades 🌐</Text>
        <Text style={styles.heroText}>
          Encontre pessoas que compartilham seus interesses.
        </Text>
      </View>

      {notLoggedIn ? (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>
            Entre na sua conta para ver e participar das comunidades.
          </Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => router.push("/login")}
          >
            <Text style={styles.primaryButtonText}>Ir para o login</Text>
          </Pressable>
        </View>
      ) : null}

      <Pressable
        style={styles.createButton}
        onPress={() => setShowCreate((value) => !value)}
      >
        <Text style={styles.createButtonText}>
          {showCreate ? "Fechar" : "+ Criar comunidade"}
        </Text>
      </Pressable>

      {showCreate ? (
        <View style={styles.createForm}>
          <Text style={styles.label}>Nome</Text>
          <TextInput
            style={styles.input}
            value={nome}
            onChangeText={setNome}
            maxLength={80}
            placeholder="Ex.: Fotografia, Games, Jardinagem..."
            placeholderTextColor="#71717A"
          />
          <Text style={styles.label}>Descrição</Text>
          <TextInput
            style={[styles.input, styles.inputMultiline]}
            value={descricao}
            onChangeText={setDescricao}
            placeholder="Sobre o que é essa comunidade?"
            placeholderTextColor="#71717A"
            multiline
            numberOfLines={4}
          />
          {createError ? (
            <Text style={styles.formError}>{createError}</Text>
          ) : null}
          <Pressable
            style={[
              styles.primaryButton,
              creating ? styles.buttonDisabled : null,
            ]}
            onPress={() => void handleCreate()}
            disabled={creating}
          >
            <Text style={styles.primaryButtonText}>
              {creating ? "Criando..." : "Criar comunidade"}
            </Text>
          </Pressable>
        </View>
      ) : null}

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {membershipError ? (
        <Text style={styles.membershipWarning}>
          Não foi possível carregar suas participações. Os botões podem não
          mostrar seu estado atualizado.
        </Text>
      ) : null}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.centerText}>Carregando as comunidades...</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={communities}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            Ainda não há comunidades. Crie a primeira!
          </Text>
          <Text style={styles.emptyText}>
            Crie uma comunidade e convide pessoas com os mesmos interesses.
          </Text>
        </View>
      }
      renderItem={({ item }) => {
        const isMember = membershipIds.has(item.id);
        const busy = busyId === item.id;
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{item.name}</Text>
            <Text style={styles.cardDescription}>
              {item.description || "Sem descrição ainda."}
            </Text>
            <Pressable
              style={[
                styles.memberButton,
                isMember ? styles.memberButtonLeave : null,
                busy ? styles.buttonDisabled : null,
              ]}
              onPress={() => void toggleMembership(item.id)}
              disabled={busy}
            >
              <Text
                style={[
                  styles.memberButtonText,
                  isMember ? styles.memberButtonTextLeave : null,
                ]}
              >
                {busy
                  ? "Aguarde..."
                  : isMember
                    ? "Sair da comunidade"
                    : "Entrar na comunidade"}
              </Text>
            </Pressable>
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090f",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#09090f",
    paddingHorizontal: 24,
  },
  centerText: {
    color: "#A1A1AA",
    fontSize: 15,
    textAlign: "center",
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 32,
  },
  hero: {
    backgroundColor: "#6D28D9",
    borderWidth: 1,
    borderColor: "rgba(196, 181, 253, 0.2)",
    borderRadius: 24,
    padding: 24,
    marginBottom: 16,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
  },
  heroText: {
    color: "rgba(255, 255, 255, 0.85)",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  noticeBox: {
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginBottom: 16,
    padding: 16,
  },
  noticeText: {
    color: "#E4E4E7",
    fontSize: 14,
    lineHeight: 21,
  },
  createButton: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    marginBottom: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  createButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  createForm: {
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginBottom: 16,
    padding: 16,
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
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: "top",
  },
  formError: {
    color: "#FCA5A5",
    fontSize: 14,
    marginTop: 12,
  },
  errorBox: {
    backgroundColor: "#450A0A",
    borderRadius: 12,
    marginBottom: 16,
    padding: 12,
  },
  errorText: {
    color: "#FECACA",
    fontSize: 14,
    lineHeight: 20,
  },
  membershipWarning: {
    color: "#FCA5A5",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  card: {
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginBottom: 12,
    padding: 20,
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
  cardDescription: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  memberButton: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  memberButtonLeave: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  memberButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  memberButtonTextLeave: {
    color: "#E4E4E7",
  },
  primaryButton: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    marginTop: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  empty: {
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyText: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    textAlign: "center",
  },
});
