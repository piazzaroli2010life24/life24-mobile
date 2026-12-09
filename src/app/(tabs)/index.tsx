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
import { Image } from "expo-image";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase/client";

type Post = {
  id: string;
  content: string | null;
  image_url: string | null;
  created_at: string;
  user_id: string;
};

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return value;
  }
}

export default function FeedScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    setError(null);
    const { data, error: queryError } = await supabase
      .from("posts")
      .select("id, content, image_url, created_at, user_id")
      .order("created_at", { ascending: false })
      .limit(50);

    if (queryError) {
      setError("Não foi possível carregar o feed. Tente novamente.");
      return;
    }

    setPosts((data ?? []) as Post[]);
  }, []);

  useEffect(() => {
    void loadPosts().finally(() => setLoading(false));
  }, [loadPosts]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadPosts();
    setRefreshing(false);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text style={styles.centerText}>Carregando o feed...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Seu feed</Text>
          <Text style={styles.subtitle}>As publicações mais recentes</Text>
        </View>
        <View style={styles.headerButtons}>
          <Pressable
            style={styles.fotosButton}
            onPress={() => router.push("/fotos")}
            accessibilityRole="button"
            accessibilityLabel="Minhas fotos"
          >
            <Text style={styles.fotosButtonText}>Minhas fotos</Text>
          </Pressable>
          <Pressable
            style={styles.postButton}
            onPress={() => router.push("/(tabs)/postar")}
            accessibilityRole="button"
            accessibilityLabel="Postar foto"
          >
            <Text style={styles.postButtonText}>+ Postar foto</Text>
          </Pressable>
        </View>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={() => void loadPosts()}>
            <Text style={styles.retryButtonText}>Tentar novamente</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        contentContainerStyle={
          posts.length === 0 ? styles.emptyList : styles.list
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Ainda não há publicações</Text>
            <Text style={styles.emptyText}>
              Seja a primeira pessoa a compartilhar uma foto com a comunidade.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            {item.image_url ? (
              <Image
                source={{ uri: item.image_url }}
                style={styles.photo}
                contentFit="cover"
                transition={200}
              />
            ) : null}
            {item.content ? (
              <Text style={styles.caption}>{item.content}</Text>
            ) : null}
            <Text style={styles.date}>{formatDate(item.created_at)}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
  },
  centerText: {
    color: "#666666",
    fontSize: 15,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
  },
  subtitle: {
    color: "#666666",
    fontSize: 14,
    marginTop: 2,
  },
  headerButtons: {
    flexDirection: "row",
    gap: 8,
  },
  fotosButton: {
    borderWidth: 1,
    borderColor: "#7257FF",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  fotosButtonText: {
    color: "#7257FF",
    fontSize: 14,
    fontWeight: "700",
  },
  postButton: {
    backgroundColor: "#7257FF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  postButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 16,
  },
  emptyList: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyText: {
    color: "#666666",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 8,
  },
  errorBox: {
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: "#FDECEC",
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: "#8B1A1A",
    fontSize: 14,
    lineHeight: 20,
  },
  retryButton: {
    alignSelf: "flex-start",
    marginTop: 8,
    backgroundColor: "#7257FF",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  card: {
    backgroundColor: "#F6F6F8",
    borderRadius: 16,
    overflow: "hidden",
    paddingBottom: 12,
  },
  photo: {
    width: "100%",
    aspectRatio: 4 / 3,
    backgroundColor: "#E5E5EA",
  },
  caption: {
    fontSize: 15,
    lineHeight: 22,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  date: {
    color: "#888888",
    fontSize: 13,
    paddingHorizontal: 14,
    paddingTop: 6,
  },
});
