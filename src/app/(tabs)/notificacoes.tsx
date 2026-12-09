import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase/client";

type Notification = {
  id: string;
  recipient_id: string;
  actor_id: string;
  type: string;
  post_id: string | null;
  comment_id: string | null;
  created_at: string;
  read_at: string | null;
};

function notificationText(type: string) {
  switch (type) {
    case "like":
      return "curtiu sua publicação.";
    case "comment":
      return "comentou na sua publicação.";
    case "friend_request":
      return "enviou um pedido de amizade.";
    case "friend":
      return "começou uma amizade com você.";
    default:
      return "interagiu com você.";
  }
}

function notificationIcon(type: string) {
  switch (type) {
    case "like":
      return "❤️";
    case "comment":
      return "💬";
    case "friend_request":
    case "friend":
      return "👥";
    default:
      return "🔔";
  }
}

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

export default function NotificacoesScreen() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [usernames, setUsernames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notLoggedIn, setNotLoggedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setError(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setNotLoggedIn(true);
      return;
    }

    const { data, error: queryError } = await supabase
      .from("notifications")
      .select(
        "id, recipient_id, actor_id, type, post_id, comment_id, created_at, read_at",
      )
      .eq("recipient_id", user.id)
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(
        `Não foi possível carregar as notificações: ${queryError.message}`,
      );
      return;
    }

    const rows = (data ?? []) as Notification[];
    setNotifications(rows);

    const actorIds = [...new Set(rows.map((item) => item.actor_id))];

    if (actorIds.length > 0) {
      const { data: profiles, error: profileError } = await supabase
        .from("profiles")
        .select("id, username")
        .in("id", actorIds);

      if (!profileError && profiles) {
        const names: Record<string, string> = {};
        (
          profiles as { id: string; username: string | null }[]
        ).forEach((profile) => {
          names[profile.id] = profile.username || "Alguém";
        });
        setUsernames(names);
      }
    }

    const unreadIds = rows.filter((item) => !item.read_at).map((item) => item.id);

    if (unreadIds.length > 0) {
      const readAt = new Date().toISOString();
      const { error: updateError } = await supabase
        .from("notifications")
        .update({ read_at: readAt })
        .in("id", unreadIds);

      if (!updateError) {
        setNotifications((current) =>
          current.map((item) =>
            unreadIds.includes(item.id) ? { ...item, read_at: readAt } : item,
          ),
        );
      }
    }
  }, []);

  useEffect(() => {
    void loadNotifications().finally(() => setLoading(false));
  }, [loadNotifications]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadNotifications();
    setRefreshing(false);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.centerText}>Carregando notificações...</Text>
      </View>
    );
  }

  if (notLoggedIn) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerTitle}>Entre na sua conta</Text>
        <Text style={styles.centerText}>
          Você precisa estar logado para ver as notificações.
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
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Notificações</Text>
        <Text style={styles.subtitle}>
          Curtidas, comentários e pedidos de amizade
        </Text>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nenhuma notificação</Text>
            <Text style={styles.emptyText}>
              Quando alguém curtir ou comentar suas publicações, aparece aqui.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View
            style={[
              styles.card,
              item.read_at ? null : styles.cardUnread,
            ]}
          >
            <Text style={styles.icon}>{notificationIcon(item.type)}</Text>
            <View style={styles.cardBody}>
              <Text style={styles.cardText}>
                <Text style={styles.actor}>
                  {usernames[item.actor_id] || "Alguém"}
                </Text>{" "}
                {notificationText(item.type)}
              </Text>
              <Text style={styles.cardDate}>
                {formatDate(item.created_at)}
              </Text>
            </View>
            {!item.read_at ? <View style={styles.unreadDot} /> : null}
          </View>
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
    paddingBottom: 16,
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
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 12,
  },
  errorText: {
    color: "#FECACA",
    fontSize: 14,
    lineHeight: 20,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 12,
  },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    padding: 16,
  },
  cardUnread: {
    borderColor: "rgba(139, 92, 246, 0.5)",
  },
  icon: {
    fontSize: 20,
  },
  cardBody: {
    flex: 1,
  },
  cardText: {
    color: "#E4E4E7",
    fontSize: 14,
    lineHeight: 21,
  },
  actor: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  cardDate: {
    color: "#71717A",
    fontSize: 12,
    marginTop: 6,
  },
  unreadDot: {
    backgroundColor: "#8B5CF6",
    borderRadius: 4,
    height: 8,
    width: 8,
    marginTop: 6,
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
