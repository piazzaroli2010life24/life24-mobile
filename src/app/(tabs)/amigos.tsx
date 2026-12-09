import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase/client";

type Profile = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
};

type FriendRequest = {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: string;
};

function nameOf(profile: Profile) {
  return profile.full_name || profile.username || "Usuário";
}

export default function AmigosScreen() {
  const [myId, setMyId] = useState("");
  const [friends, setFriends] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notLoggedIn, setNotLoggedIn] = useState(false);

  const loadData = useCallback(async () => {
    setError(null);
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setNotLoggedIn(true);
      setLoading(false);
      return;
    }

    const userId = user.id;
    setMyId(userId);

    const [{ data: people, error: peopleError }, { data: requestData, error: requestError }] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, username, full_name, avatar_url")
          .neq("id", userId)
          .order("username"),
        supabase
          .from("friend_requests")
          .select("id, sender_id, receiver_id, status")
          .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
          .eq("status", "pending"),
      ]);

    if (peopleError) setError(peopleError.message);
    if (requestError) setError(requestError.message);

    const allProfiles = (people ?? []) as Profile[];
    const allRequests = (requestData ?? []) as FriendRequest[];

    setProfiles(allProfiles);
    setRequests(allRequests);

    const acceptedIds = new Set(
      allRequests
        .filter((request) => request.status === "accepted")
        .map((request) =>
          request.sender_id === userId
            ? request.receiver_id
            : request.sender_id,
        ),
    );

    const { data: acceptedRequests, error: acceptedError } = await supabase
      .from("friend_requests")
      .select("sender_id, receiver_id")
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .eq("status", "accepted");

    if (acceptedError) {
      setError(acceptedError.message);
    } else {
      for (const request of acceptedRequests ?? []) {
        acceptedIds.add(
          request.sender_id === userId
            ? request.receiver_id
            : request.sender_id,
        );
      }
    }

    setFriends(allProfiles.filter((profile) => acceptedIds.has(profile.id)));
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function searchPeople() {
    const term = search.trim().replace(/^@/, "");
    if (!term) {
      setResults([]);
      setNotice("Digite um nome ou nome de usuário para buscar.");
      return;
    }

    setSearching(true);
    setNotice(null);
    setError(null);

    const { data, error: searchError } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .neq("id", myId)
      .or(`username.ilike.%${term}%,full_name.ilike.%${term}%`)
      .limit(20);

    if (searchError) {
      setError(searchError.message);
      setResults([]);
    } else {
      setResults((data ?? []) as Profile[]);
    }

    setSearching(false);
  }

  async function sendRequest(profile: Profile) {
    setBusyId(profile.id);
    setError(null);
    setNotice(null);

    const alreadyRequested = requests.some(
      (request) =>
        (request.sender_id === myId && request.receiver_id === profile.id) ||
        (request.receiver_id === myId && request.sender_id === profile.id),
    );

    if (alreadyRequested) {
      setNotice("Você já tem uma solicitação pendente com essa pessoa.");
      setBusyId("");
      return;
    }

    // Igual à web: os ids são guardados em ordem, não como remetente/destinatário.
    const first = myId < profile.id ? myId : profile.id;
    const second = myId < profile.id ? profile.id : myId;

    const { error: insertError } = await supabase
      .from("friend_requests")
      .insert({
        sender_id: first,
        receiver_id: second,
        status: "pending",
      });

    if (insertError) {
      setError(insertError.message);
    } else {
      setNotice(`Solicitação enviada para ${nameOf(profile)}.`);
      await loadData();
    }

    setBusyId("");
  }

  async function respondToRequest(request: FriendRequest, accept: boolean) {
    setBusyId(request.id);
    setError(null);

    if (accept) {
      const { error: updateError } = await supabase
        .from("friend_requests")
        .update({ status: "accepted" })
        .eq("id", request.id)
        .eq("receiver_id", myId);

      if (updateError) setError(updateError.message);
    } else {
      const { error: deleteError } = await supabase
        .from("friend_requests")
        .delete()
        .eq("id", request.id)
        .eq("receiver_id", myId);

      if (deleteError) setError(deleteError.message);
    }

    await loadData();
    setBusyId("");
  }

  const incomingRequests = requests.filter(
    (request) =>
      request.receiver_id === myId && request.status === "pending",
  );

  const outgoingIds = new Set(
    requests
      .filter((request) => request.sender_id === myId)
      .map((request) => request.receiver_id),
  );

  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  const friendIds = new Set(friends.map((friend) => friend.id));

  function renderPerson(
    profile: Profile,
    action: React.ReactNode,
  ) {
    return (
      <View key={profile.id} style={styles.personRow}>
        {profile.avatar_url ? (
          <Image
            source={{ uri: profile.avatar_url }}
            style={styles.avatar}
            contentFit="cover"
          />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarInitial}>
              {nameOf(profile).trim().charAt(0).toUpperCase() || "?"}
            </Text>
          </View>
        )}
        <View style={styles.personInfo}>
          <Text style={styles.personName}>{nameOf(profile)}</Text>
          {profile.username ? (
            <Text style={styles.personUsername}>@{profile.username}</Text>
          ) : null}
        </View>
        {action}
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.centerText}>Carregando amigos...</Text>
      </View>
    );
  }

  if (notLoggedIn) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerTitle}>Entre na sua conta</Text>
        <Text style={styles.centerText}>
          Você precisa estar logado para gerenciar seus amigos.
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

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={[]}
      renderItem={() => null}
      ListHeaderComponent={
        <View>
          <Text style={styles.title}>Amigos</Text>
          <Text style={styles.subtitle}>
            Encontre pessoas e gerencie suas amizades
          </Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          {notice ? (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>{notice}</Text>
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>Buscar pessoas</Text>
          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Nome ou @usuário"
              placeholderTextColor="#71717A"
              autoCapitalize="none"
              accessibilityLabel="Buscar pessoas"
            />
            <Pressable
              style={styles.searchButton}
              onPress={() => void searchPeople()}
              disabled={searching}
            >
              <Text style={styles.searchButtonText}>
                {searching ? "..." : "Buscar"}
              </Text>
            </Pressable>
          </View>

          {results.map((profile) => {
            const isFriend = friendIds.has(profile.id);
            const pending = outgoingIds.has(profile.id);
            return renderPerson(
              profile,
              isFriend ? (
                <Text style={styles.friendBadge}>Amigo</Text>
              ) : pending ? (
                <Text style={styles.pendingBadge}>Pendente</Text>
              ) : (
                <Pressable
                  style={styles.addButton}
                  onPress={() => void sendRequest(profile)}
                  disabled={busyId === profile.id}
                >
                  <Text style={styles.addButtonText}>
                    {busyId === profile.id ? "..." : "Adicionar"}
                  </Text>
                </Pressable>
              ),
            );
          })}

          {incomingRequests.length > 0 ? (
            <View>
              <Text style={styles.sectionTitle}>
                Pedidos recebidos ({incomingRequests.length})
              </Text>
              {incomingRequests.map((request) => {
                const sender = profileById.get(request.sender_id);
                if (!sender) return null;
                return (
                  <View key={request.id} style={styles.personRow}>
                    <View style={styles.avatarPlaceholder}>
                      <Text style={styles.avatarInitial}>
                        {nameOf(sender).trim().charAt(0).toUpperCase() || "?"}
                      </Text>
                    </View>
                    <View style={styles.personInfo}>
                      <Text style={styles.personName}>{nameOf(sender)}</Text>
                      <Text style={styles.personUsername}>
                        quer ser seu amigo
                      </Text>
                    </View>
                    <View style={styles.requestButtons}>
                      <Pressable
                        style={styles.acceptButton}
                        onPress={() => void respondToRequest(request, true)}
                        disabled={busyId === request.id}
                      >
                        <Text style={styles.acceptButtonText}>Aceitar</Text>
                      </Pressable>
                      <Pressable
                        style={styles.declineButton}
                        onPress={() => void respondToRequest(request, false)}
                        disabled={busyId === request.id}
                      >
                        <Text style={styles.declineButtonText}>Recusar</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>
            Meus amigos ({friends.length})
          </Text>
          {friends.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                Você ainda não tem amigos. Busque pessoas acima e envie um
                pedido de amizade.
              </Text>
            </View>
          ) : (
            friends.map((friend) =>
              renderPerson(
                friend,
                <Pressable
                  style={styles.chatButton}
                  onPress={() => router.push("/(tabs)/chat")}
                >
                  <Text style={styles.chatButtonText}>Mensagem</Text>
                </Pressable>,
              ),
            )
          )}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090f",
  },
  content: {
    paddingHorizontal: 20,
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
  title: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
  },
  subtitle: {
    color: "#A1A1AA",
    fontSize: 14,
    marginTop: 4,
  },
  errorBox: {
    backgroundColor: "#450A0A",
    borderRadius: 12,
    marginTop: 16,
    padding: 12,
  },
  errorText: {
    color: "#FECACA",
    fontSize: 14,
    lineHeight: 20,
  },
  noticeBox: {
    backgroundColor: "rgba(139, 92, 246, 0.15)",
    borderRadius: 12,
    marginTop: 16,
    padding: 12,
  },
  noticeText: {
    color: "#DDD6FE",
    fontSize: 14,
    lineHeight: 20,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    marginTop: 24,
    marginBottom: 12,
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    color: "#FFFFFF",
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  searchButton: {
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  searchButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  personRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginBottom: 12,
    padding: 14,
  },
  avatar: {
    height: 48,
    width: 48,
    borderRadius: 24,
    backgroundColor: "#1F1F28",
  },
  avatarPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderRadius: 24,
    height: 48,
    width: 48,
  },
  avatarInitial: {
    color: "#DDD6FE",
    fontSize: 20,
    fontWeight: "800",
  },
  personInfo: {
    flex: 1,
  },
  personName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  personUsername: {
    color: "#A1A1AA",
    fontSize: 13,
    marginTop: 2,
  },
  addButton: {
    backgroundColor: "#7C3AED",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  addButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  friendBadge: {
    color: "#86EFAC",
    fontSize: 13,
    fontWeight: "700",
  },
  pendingBadge: {
    color: "#FCD34D",
    fontSize: 13,
    fontWeight: "700",
  },
  requestButtons: {
    flexDirection: "row",
    gap: 8,
  },
  acceptButton: {
    backgroundColor: "#7C3AED",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  acceptButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  declineButton: {
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  declineButtonText: {
    color: "#E4E4E7",
    fontSize: 13,
    fontWeight: "700",
  },
  chatButton: {
    backgroundColor: "rgba(139, 92, 246, 0.15)",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chatButtonText: {
    color: "#DDD6FE",
    fontSize: 13,
    fontWeight: "700",
  },
  empty: {
    alignItems: "center",
    paddingVertical: 16,
  },
  emptyText: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  primaryButton: {
    alignSelf: "center",
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
