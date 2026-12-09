import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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

type Photo = {
  id: string;
  image_url: string;
  content: string | null;
  created_at: string;
};

export default function FotosScreen() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [username, setUsername] = useState("Meu perfil");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notLoggedIn, setNotLoggedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadPhotos = useCallback(async () => {
    setError(null);
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setNotLoggedIn(true);
      return;
    }

    setUsername(
      user.user_metadata?.username ||
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "Meu perfil",
    );

    const { data, error: queryError } = await supabase
      .from("posts")
      .select("id, image_url, content, created_at")
      .eq("user_id", user.id)
      .not("image_url", "is", null)
      .order("created_at", { ascending: false });

    if (queryError) {
      setError("Não foi possível carregar suas fotos.");
      return;
    }

    setPhotos(((data ?? []) as Photo[]).filter((post) => post.image_url));
  }, []);

  useEffect(() => {
    void loadPhotos().finally(() => setLoading(false));
  }, [loadPhotos]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadPhotos();
    setRefreshing(false);
  }

  function confirmDelete(photo: Photo) {
    Alert.alert(
      "Apagar esta publicação?",
      "Essa ação não pode ser desfeita.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Apagar",
          style: "destructive",
          onPress: () => void deletePhoto(photo),
        },
      ],
    );
  }

  async function deletePhoto(photo: Photo) {
    setError(null);
    setDeletingId(photo.id);

    const { error: deleteError } = await supabase
      .from("posts")
      .delete()
      .eq("id", photo.id);

    if (deleteError) {
      setError(`Não foi possível apagar a publicação: ${deleteError.message}`);
      setDeletingId(null);
      return;
    }

    const marker = "/storage/v1/object/public/posts/";
    const markerIndex = photo.image_url.indexOf(marker);

    if (markerIndex !== -1) {
      const filePath = decodeURIComponent(
        photo.image_url.slice(markerIndex + marker.length).split("?")[0],
      );
      await supabase.storage.from("posts").remove([filePath]);
    }

    setPhotos((current) => current.filter((item) => item.id !== photo.id));
    setDeletingId(null);
  }

  const header = (
    <View>
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backButtonText}>← Voltar</Text>
      </Pressable>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarInitial}>
            {username.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.eyebrow}>Seu espaço</Text>
          <Text style={styles.profileName}>{username}</Text>
          <Text style={styles.profileCount}>
            {photos.length}{" "}
            {photos.length === 1 ? "foto publicada" : "fotos publicadas"}
          </Text>
        </View>
      </View>

      <View style={styles.headingRow}>
        <View>
          <Text style={styles.eyebrow}>Momentos compartilhados</Text>
          <Text style={styles.heading}>Suas fotos</Text>
        </View>
        <Text style={styles.count}>{photos.length}</Text>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.centerText}>Carregando suas fotos...</Text>
      </View>
    );
  }

  if (notLoggedIn) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerTitle}>Entre na sua conta</Text>
        <Text style={styles.centerText}>
          Você precisa estar logado para ver a sua galeria.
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
      data={photos}
      keyExtractor={(item) => item.id}
      numColumns={3}
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Você ainda não tem fotos</Text>
          <Text style={styles.emptyText}>
            Publique uma foto no feed e ela aparece aqui.
          </Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => router.push("/(tabs)/postar")}
          >
            <Text style={styles.primaryButtonText}>Postar uma foto</Text>
          </Pressable>
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.cell}>
          <Image
            source={{ uri: item.image_url }}
            style={styles.photo}
            contentFit="cover"
            transition={200}
          />
          <Pressable
            style={styles.deleteButton}
            onPress={() => confirmDelete(item)}
            disabled={deletingId === item.id}
            accessibilityRole="button"
            accessibilityLabel="Apagar foto"
          >
            <Text style={styles.deleteButtonText}>
              {deletingId === item.id ? "..." : "✕"}
            </Text>
          </Pressable>
        </View>
      )}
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
  list: {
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
  profileCard: {
    alignItems: "center",
    flexDirection: "row",
    gap: 16,
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginBottom: 24,
    padding: 16,
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderRadius: 32,
    height: 64,
    width: 64,
  },
  avatarInitial: {
    color: "#DDD6FE",
    fontSize: 28,
    fontWeight: "800",
  },
  profileInfo: {
    flex: 1,
  },
  eyebrow: {
    color: "#C4B5FD",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  profileName: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
    marginTop: 4,
  },
  profileCount: {
    color: "#A1A1AA",
    fontSize: 13,
    marginTop: 4,
  },
  headingRow: {
    alignItems: "flex-end",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  heading: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
    marginTop: 4,
  },
  count: {
    color: "#71717A",
    fontSize: 14,
    fontWeight: "700",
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
  cell: {
    flex: 1,
    aspectRatio: 1,
    margin: 2,
  },
  photo: {
    flex: 1,
    backgroundColor: "#1F1F28",
    borderRadius: 8,
  },
  deleteButton: {
    position: "absolute",
    top: 6,
    right: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    borderRadius: 14,
    height: 28,
    width: 28,
  },
  deleteButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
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
