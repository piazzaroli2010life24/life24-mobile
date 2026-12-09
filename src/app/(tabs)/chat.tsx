import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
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

type Conversation = {
  id: string;
  user_one: string;
  user_two: string;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

function displayName(profile: Profile) {
  return profile.full_name || profile.username || "Usuário";
}

function formatTime(value: string) {
  try {
    return new Date(value).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function ChatScreen() {
  const [myId, setMyId] = useState("");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notLoggedIn, setNotLoggedIn] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  const loadMessages = useCallback(async (conversationId: string) => {
    const { data, error: queryError } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    if (queryError) {
      setError(queryError.message);
      return;
    }

    setMessages((data ?? []) as Message[]);
  }, []);

  const loadChat = useCallback(async () => {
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

    const [profilesResult, conversationsResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, username, full_name, avatar_url")
        .neq("id", userId)
        .order("username"),
      supabase
        .from("conversations")
        .select("id, user_one, user_two")
        .or(`user_one.eq.${userId},user_two.eq.${userId}`),
    ]);

    if (profilesResult.error) {
      setError(profilesResult.error.message);
    } else {
      setProfiles((profilesResult.data ?? []) as Profile[]);
    }

    if (conversationsResult.error) {
      setError(conversationsResult.error.message);
    } else {
      setConversations((conversationsResult.data ?? []) as Conversation[]);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadChat();
  }, [loadChat]);

  function getConversation(profile: Profile) {
    return conversations.find(
      (conversation) =>
        (conversation.user_one === myId &&
          conversation.user_two === profile.id) ||
        (conversation.user_two === myId &&
          conversation.user_one === profile.id),
    );
  }

  async function openConversation(profile: Profile) {
    setError(null);
    setSelectedProfile(profile);
    setMessages([]);

    const first = myId < profile.id ? myId : profile.id;
    const second = myId < profile.id ? profile.id : myId;

    const { data: existing, error: lookupError } = await supabase
      .from("conversations")
      .select("id, user_one, user_two")
      .eq("user_one", first)
      .eq("user_two", second)
      .maybeSingle();

    if (lookupError) {
      setError(lookupError.message);
      return;
    }

    let conversation: Conversation | null = existing as Conversation | null;

    if (!conversation) {
      const { data: created, error: insertError } = await supabase
        .from("conversations")
        .insert({ user_one: first, user_two: second })
        .select("id, user_one, user_two")
        .single();

      if (insertError) {
        setError(insertError.message);
        return;
      }

      conversation = created as Conversation;
    }

    setConversations((current) =>
      current.some((item) => item.id === conversation!.id)
        ? current
        : [...current, conversation!],
    );

    await loadMessages(conversation.id);
  }

  async function sendMessage() {
    const content = text.trim();
    if (!content || !selectedProfile || sending) return;

    const conversation = getConversation(selectedProfile);
    if (!conversation) {
      setError("Não foi possível encontrar essa conversa. Tente novamente.");
      return;
    }

    setSending(true);
    setError(null);

    const { error: sendError } = await supabase.from("messages").insert({
      conversation_id: conversation.id,
      sender_id: myId,
      content,
    });

    if (sendError) {
      setError(sendError.message);
    } else {
      setText("");
      await loadMessages(conversation.id);
    }

    setSending(false);
  }

  useEffect(() => {
    const conversation = selectedProfile
      ? getConversation(selectedProfile)
      : null;

    if (!conversation) return;

    const channel = supabase
      .channel(`chat-${conversation.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversation.id}`,
        },
        (payload) => {
          const newMessage = payload.new as Message;
          setMessages((current) =>
            current.some((message) => message.id === newMessage.id)
              ? current
              : [...current, newMessage],
          );
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
    // A assinatura deve mudar quando a conversa selecionada mudar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProfile?.id, conversations]);

  useEffect(() => {
    if (messages.length > 0) {
      listRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages.length]);

  const filteredProfiles = profiles.filter((profile) =>
    displayName(profile).toLowerCase().includes(search.toLowerCase()),
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.centerText}>Carregando mensagens...</Text>
      </View>
    );
  }

  if (notLoggedIn) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerTitle}>Entre na sua conta</Text>
        <Text style={styles.centerText}>
          Você precisa estar logado para acessar as mensagens.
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

  if (selectedProfile) {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <View style={styles.chatHeader}>
          <Pressable
            onPress={() => setSelectedProfile(null)}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>← Voltar</Text>
          </Pressable>
          <Text style={styles.chatName}>{displayName(selectedProfile)}</Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          ListEmptyComponent={
            <View style={styles.emptyMessages}>
              <Text style={styles.emptyText}>
                Nenhuma mensagem ainda. Diga oi!
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const mine = item.sender_id === myId;
            return (
              <View
                style={[
                  styles.messageRow,
                  mine ? styles.messageRowMine : styles.messageRowTheirs,
                ]}
              >
                <View
                  style={[
                    styles.bubble,
                    mine ? styles.bubbleMine : styles.bubbleTheirs,
                  ]}
                >
                  <Text style={styles.bubbleText}>{item.content}</Text>
                  <Text style={styles.bubbleTime}>
                    {formatTime(item.created_at)}
                  </Text>
                </View>
              </View>
            );
          }}
        />

        <View style={styles.composer}>
          <TextInput
            style={styles.composerInput}
            value={text}
            onChangeText={setText}
            placeholder="Escreva uma mensagem..."
            placeholderTextColor="#71717A"
            multiline
          />
          <Pressable
            style={[styles.sendButton, sending ? styles.buttonDisabled : null]}
            onPress={() => void sendMessage()}
            disabled={sending}
          >
            <Text style={styles.sendButtonText}>Enviar</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mensagens</Text>
        <Text style={styles.subtitle}>Converse com as pessoas</Text>
        <TextInput
          style={styles.search}
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar pessoas..."
          placeholderTextColor="#71717A"
          accessibilityLabel="Buscar pessoas"
        />
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <FlatList
        data={filteredProfiles}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Ninguém por aqui ainda</Text>
            <Text style={styles.emptyText}>
              Quando outras pessoas criarem conta, elas aparecem aqui.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.personRow}
            onPress={() => void openConversation(item)}
          >
            {item.avatar_url ? (
              <Image
                source={{ uri: item.avatar_url }}
                style={styles.avatar}
                contentFit="cover"
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>
                  {displayName(item).trim().charAt(0).toUpperCase() || "?"}
                </Text>
              </View>
            )}
            <View style={styles.personInfo}>
              <Text style={styles.personName}>{displayName(item)}</Text>
              {item.username ? (
                <Text style={styles.personUsername}>@{item.username}</Text>
              ) : null}
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}
      />
    </View>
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
  header: {
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 12,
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
  search: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    color: "#FFFFFF",
    fontSize: 15,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 32,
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
  chevron: {
    color: "#71717A",
    fontSize: 22,
    fontWeight: "700",
  },
  empty: {
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  emptyText: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    textAlign: "center",
  },
  errorBox: {
    backgroundColor: "#450A0A",
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 12,
  },
  errorText: {
    color: "#FECACA",
    fontSize: 14,
    lineHeight: 20,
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
  chatHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  backButton: {
    paddingVertical: 4,
  },
  backButtonText: {
    color: "#C4B5FD",
    fontSize: 14,
    fontWeight: "600",
  },
  chatName: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  messagesList: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 8,
  },
  emptyMessages: {
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyText: {
    color: "#A1A1AA",
    fontSize: 14,
  },
  messageRow: {
    flexDirection: "row",
  },
  messageRowMine: {
    justifyContent: "flex-end",
  },
  messageRowTheirs: {
    justifyContent: "flex-start",
  },
  bubble: {
    maxWidth: "80%",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleMine: {
    backgroundColor: "#7C3AED",
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    backgroundColor: "#1F1F28",
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    color: "#FFFFFF",
    fontSize: 15,
    lineHeight: 21,
  },
  bubbleTime: {
    color: "rgba(255, 255, 255, 0.6)",
    fontSize: 11,
    marginTop: 4,
    textAlign: "right",
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 24,
  },
  composerInput: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 20,
    color: "#FFFFFF",
    fontSize: 15,
    maxHeight: 120,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendButton: {
    backgroundColor: "#7C3AED",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  sendButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
