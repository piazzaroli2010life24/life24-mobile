import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { VideoView, useVideoPlayer } from "expo-video";
import { Life24Colors } from "@/constants/life24-theme";
import { supabase } from "@/lib/supabase/client";

type Story = {
  id: string;
  user_id: string;
  media_url: string;
  media_type: string;
  created_at: string;
  expires_at: string;
  profile: {
    username: string | null;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
};

type StoryGroup = {
  userId: string;
  name: string;
  avatarUrl: string | null;
  stories: Story[];
};

function displayName(profile: Story["profile"]) {
  return profile?.full_name || profile?.username || "Usuário";
}

function hoursLeft(expiresAt: string) {
  const diff = new Date(expiresAt).getTime() - Date.now();
  const hours = Math.max(0, Math.floor(diff / 1000 / 60 / 60));
  if (hours < 1) return "menos de 1h restantes";
  return hours === 1 ? "1h restante" : `${hours}h restantes`;
}

function StoryViewerMedia({ story }: { story: Story }) {
  const player = useVideoPlayer(story.media_url, (player) => {
    player.loop = true;
    void player.play();
  });

  if (story.media_type === "video") {
    return (
      <VideoView
        player={player}
        style={styles.viewerMedia}
        allowsFullscreen
        nativeControls
      />
    );
  }

  return (
    <Image
      source={{ uri: story.media_url }}
      style={styles.viewerMedia}
      contentFit="contain"
      transition={200}
    />
  );
}

export default function StoriesScreen() {
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [duration, setDuration] = useState<24 | 48>(24);
  const [viewerGroup, setViewerGroup] = useState<StoryGroup | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);

  const loadStories = useCallback(async () => {
    setError(null);
    const { data: storiesData, error: queryError } = await supabase
      .from("stories")
      .select("id, user_id, media_url, media_type, created_at, expires_at")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });

    if (queryError) {
      setError("Não foi possível carregar os stories.");
      return;
    }

    const rows = (storiesData ?? []) as Omit<Story, "profile">[];
    const userIds = [...new Set(rows.map((story) => story.user_id))];

    let profilesById = new Map<string, Story["profile"]>();
    if (userIds.length > 0) {
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, username, full_name, avatar_url")
        .in("id", userIds);
      profilesById = new Map(
        ((profilesData ?? []) as { id: string }[]).map((profile) => [
          profile.id,
          profile as unknown as Story["profile"],
        ]),
      );
    }

    const withProfile: Story[] = rows.map((story) => ({
      ...story,
      profile: profilesById.get(story.user_id) ?? null,
    }));

    const grouped = new Map<string, StoryGroup>();
    for (const story of withProfile) {
      const existing = grouped.get(story.user_id);
      if (existing) {
        existing.stories.push(story);
      } else {
        grouped.set(story.user_id, {
          userId: story.user_id,
          name: displayName(story.profile),
          avatarUrl: story.profile?.avatar_url ?? null,
          stories: [story],
        });
      }
    }

    setGroups([...grouped.values()]);
  }, []);

  useEffect(() => {
    void loadStories().finally(() => setLoading(false));
  }, [loadStories]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadStories();
    setRefreshing(false);
  }

  async function createStory() {
    setMessage(null);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      setMessage("Permita o acesso à galeria para escolher uma foto ou vídeo.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsEditing: false,
      quality: 0.8,
    });

    if (result.canceled || result.assets.length === 0) return;

    const asset = result.assets[0];
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setMessage("Entre na sua conta para publicar um story.");
      return;
    }

    setUploading(true);

    try {
      const isVideo = asset.type === "video";
      const extension =
        asset.fileName?.split(".").pop()?.toLowerCase() ||
        (isVideo ? "mp4" : "jpg");
      const path = `${user.id}/${crypto.randomUUID()}.${extension}`;

      const response = await fetch(asset.uri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from("stories")
        .upload(path, blob, {
          upsert: false,
          contentType: isVideo
            ? `video/${extension}`
            : `image/${extension === "jpg" ? "jpeg" : extension}`,
        });

      if (uploadError) {
        setMessage(`Não foi possível enviar o arquivo: ${uploadError.message}`);
        return;
      }

      const { data: publicUrl } = supabase.storage
        .from("stories")
        .getPublicUrl(path);

      const now = new Date();
      const expires = new Date(now.getTime() + duration * 60 * 60 * 1000);

      const { error: insertError } = await supabase.from("stories").insert({
        user_id: user.id,
        media_url: publicUrl.publicUrl,
        media_type: isVideo ? "video" : "image",
        duration_hours: duration,
        created_at: now.toISOString(),
        expires_at: expires.toISOString(),
      });

      if (insertError) {
        await supabase.storage.from("stories").remove([path]);
        setMessage(`Não foi possível salvar o story: ${insertError.message}`);
        return;
      }

      setMessage("Story publicado com sucesso!");
      await loadStories();
    } finally {
      setUploading(false);
    }
  }

  const header = (
    <View>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.kicker}>Conecta</Text>
          <Text style={styles.title}>Stories</Text>
        </View>
        <Pressable
          style={[styles.createButton, uploading ? styles.buttonDisabled : null]}
          onPress={() => void createStory()}
          disabled={uploading}
        >
          <Text style={styles.createButtonText}>
            {uploading ? "Publicando..." : "+ Criar story"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.durationRow}>
        <Text style={styles.durationLabel}>Duração do story:</Text>
        {([24, 48] as const).map((hours) => (
          <Pressable
            key={hours}
            style={[
              styles.durationChip,
              duration === hours ? styles.durationChipActive : null,
            ]}
            onPress={() => setDuration(hours)}
          >
            <Text
              style={[
                styles.durationChipText,
                duration === hours ? styles.durationChipTextActive : null,
              ]}
            >
              {hours}h
            </Text>
          </Pressable>
        ))}
      </View>

      {message ? <Text style={styles.message}>{message}</Text> : null}
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>Stories recentes</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.centerText}>Carregando os stories...</Text>
      </View>
    );
  }

  const viewerStory = viewerGroup?.stories[viewerIndex] ?? null;

  return (
    <View style={styles.container}>
      <FlatList
        style={styles.list}
        data={groups}
        keyExtractor={(item) => item.userId}
        ListHeaderComponent={header}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nenhum story ativo</Text>
            <Text style={styles.emptyText}>
              Crie o primeiro story — ele fica no ar por 24 ou 48 horas.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.groupRow}
            onPress={() => {
              setViewerGroup(item);
              setViewerIndex(0);
            }}
          >
            {item.avatarUrl ? (
              <Image
                source={{ uri: item.avatarUrl }}
                style={styles.avatar}
                contentFit="cover"
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>
                  {item.name.trim().charAt(0).toUpperCase() || "?"}
                </Text>
              </View>
            )}
            <View style={styles.groupInfo}>
              <Text style={styles.groupName}>{item.name}</Text>
              <Text style={styles.groupMeta}>
                {item.stories.length}{" "}
                {item.stories.length === 1 ? "story" : "stories"} ·{" "}
                {hoursLeft(item.stories[0].expires_at)}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )}
      />

      <Modal visible={viewerGroup !== null} animationType="slide">
        <View style={styles.viewer}>
          <View style={styles.viewerHeader}>
            <Pressable
              onPress={() => setViewerGroup(null)}
              style={styles.viewerClose}
            >
              <Text style={styles.viewerCloseText}>✕ Fechar</Text>
            </Pressable>
            <Text style={styles.viewerName}>{viewerGroup?.name}</Text>
            {viewerStory ? (
              <Text style={styles.viewerMeta}>
                {hoursLeft(viewerStory.expires_at)}
              </Text>
            ) : null}
          </View>

          {viewerStory ? (
            <StoryViewerMedia story={viewerStory} />
          ) : null}

          {viewerGroup && viewerGroup.stories.length > 1 ? (
            <View style={styles.viewerNav}>
              <Pressable
                style={[
                  styles.viewerNavButton,
                  viewerIndex === 0 ? styles.buttonDisabled : null,
                ]}
                disabled={viewerIndex === 0}
                onPress={() => setViewerIndex((i) => Math.max(0, i - 1))}
              >
                <Text style={styles.viewerNavText}>← Anterior</Text>
              </Pressable>
              <Text style={styles.viewerCount}>
                {viewerIndex + 1} de {viewerGroup.stories.length}
              </Text>
              <Pressable
                style={[
                  styles.viewerNavButton,
                  viewerIndex === viewerGroup.stories.length - 1
                    ? styles.buttonDisabled
                    : null,
                ]}
                disabled={viewerIndex === viewerGroup.stories.length - 1}
                onPress={() =>
                  setViewerIndex((i) =>
                    Math.min(viewerGroup.stories.length - 1, i + 1),
                  )
                }
              >
                <Text style={styles.viewerNavText}>Próximo →</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Life24Colors.background,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: Life24Colors.background,
  },
  centerText: {
    color: "#A1A1AA",
    fontSize: 15,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 32,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  kicker: {
    color: "#C4B5FD",
    fontSize: 14,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 2,
  },
  createButton: {
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  createButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  durationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  durationLabel: {
    color: "#A1A1AA",
    fontSize: 13,
  },
  durationChip: {
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  durationChipActive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
  },
  durationChipText: {
    color: "#D4D4D8",
    fontSize: 13,
    fontWeight: "700",
  },
  durationChipTextActive: {
    color: "#111827",
  },
  message: {
    color: "#DDD6FE",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  errorBox: {
    backgroundColor: "#450A0A",
    borderRadius: 12,
    marginBottom: 12,
    padding: 12,
  },
  errorText: {
    color: "#FECACA",
    fontSize: 14,
    lineHeight: 20,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
  },
  groupRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    backgroundColor: Life24Colors.surface,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginBottom: 12,
    padding: 14,
  },
  avatar: {
    height: 52,
    width: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: "#8B5CF6",
    backgroundColor: "#1F1F28",
  },
  avatarPlaceholder: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderRadius: 26,
    borderWidth: 2,
    borderColor: "#8B5CF6",
    height: 52,
    width: 52,
  },
  avatarInitial: {
    color: "#DDD6FE",
    fontSize: 20,
    fontWeight: "800",
  },
  groupInfo: {
    flex: 1,
  },
  groupName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  groupMeta: {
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
  buttonDisabled: {
    opacity: 0.5,
  },
  viewer: {
    flex: 1,
    backgroundColor: "#000000",
    paddingTop: 56,
    paddingBottom: 32,
  },
  viewerHeader: {
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  viewerClose: {
    alignSelf: "flex-start",
  },
  viewerCloseText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  viewerName: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  viewerMeta: {
    color: "#A1A1AA",
    fontSize: 12,
  },
  viewerMedia: {
    flex: 1,
    width: "100%",
    backgroundColor: "#000000",
  },
  viewerNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  viewerNavButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  viewerNavText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  viewerCount: {
    color: "#A1A1AA",
    fontSize: 13,
  },
});
