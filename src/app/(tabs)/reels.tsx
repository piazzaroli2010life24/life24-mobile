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
import * as ImagePicker from "expo-image-picker";
import { VideoView, useVideoPlayer } from "expo-video";
import { supabase } from "@/lib/supabase/client";

type Reel = {
  id: string;
  video_url: string;
  caption: string | null;
  created_at: string;
};

const MAX_DURATION_SECONDS = 90;
const BUCKET_NAME = "reels";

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

function ReelCard({ reel }: { reel: Reel }) {
  const player = useVideoPlayer(reel.video_url, (player) => {
    player.loop = true;
  });

  return (
    <View style={styles.card}>
      <VideoView
        player={player}
        style={styles.video}
        allowsFullscreen
        allowsPictureInPicture
        nativeControls
      />
      <View style={styles.cardBody}>
        {reel.caption ? (
          <Text style={styles.caption}>{reel.caption}</Text>
        ) : null}
        <Text style={styles.date}>{formatDate(reel.created_at)}</Text>
        <Text style={styles.hint}>Toque no vídeo para assistir com som.</Text>
      </View>
    </View>
  );
}

export default function ReelsScreen() {
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [caption, setCaption] = useState("");
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [selectedUri, setSelectedUri] = useState<string | null>(null);
  const [selectedDuration, setSelectedDuration] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadReels = useCallback(async () => {
    setError(null);
    const { data, error: queryError } = await supabase
      .from("reels")
      .select("id, video_url, caption, created_at")
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(`Não foi possível carregar os Reels: ${queryError.message}`);
      return;
    }

    setReels((data ?? []) as Reel[]);
  }, []);

  useEffect(() => {
    void loadReels().finally(() => setLoading(false));
  }, [loadReels]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadReels();
    setRefreshing(false);
  }

  async function pickVideo() {
    setMessage(null);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      setMessage("Permita o acesso à galeria para escolher um vídeo.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      allowsEditing: false,
      quality: 1,
    });

    if (result.canceled || result.assets.length === 0) return;

    const asset = result.assets[0];
    const durationSeconds = asset.duration ? asset.duration / 1000 : 0;

    if (durationSeconds > MAX_DURATION_SECONDS) {
      setMessage("O vídeo precisa ter no máximo 90 segundos.");
      return;
    }

    setSelectedUri(asset.uri);
    setSelectedName(asset.fileName ?? "video.mp4");
    setSelectedDuration(durationSeconds);
    setMessage(
      `Vídeo selecionado${durationSeconds ? ` (${Math.ceil(durationSeconds)}s)` : ""}.`,
    );
  }

  async function handleUpload() {
    setMessage(null);

    if (!selectedUri) {
      setMessage("Escolha um vídeo antes de publicar.");
      return;
    }

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setMessage("Entre na sua conta para publicar um Reel.");
      return;
    }

    setUploading(true);

    try {
      const extension =
        selectedName?.split(".").pop()?.toLowerCase() || "mp4";
      const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

      const response = await fetch(selectedUri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(filePath, blob, {
          contentType: `video/${extension}`,
          upsert: false,
        });

      if (uploadError) {
        setMessage(`Falha ao enviar o vídeo: ${uploadError.message}`);
        return;
      }

      const { data: publicData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(filePath);

      const { data: insertedReel, error: insertError } = await supabase
        .from("reels")
        .insert({
          user_id: user.id,
          video_url: publicData.publicUrl,
          caption: caption.trim() || null,
        })
        .select("id, video_url, caption, created_at")
        .single();

      if (insertError) {
        setMessage(
          `Vídeo enviado, mas não foi possível salvar o Reel: ${insertError.message}`,
        );
        return;
      }

      setReels((current) => [insertedReel as Reel, ...current]);
      setCaption("");
      setSelectedUri(null);
      setSelectedName(null);
      setSelectedDuration(0);
      setMessage("Reel publicado!");
    } finally {
      setUploading(false);
    }
  }

  const header = (
    <View>
      <View style={styles.intro}>
        <Text style={styles.eyebrow}>Life24 • Vídeos curtos</Text>
        <Text style={styles.title}>Seu momento,{"\n"}em movimento.</Text>
        <Text style={styles.introText}>
          Descubra e compartilhe vídeos verticais de até 90 segundos.
        </Text>
      </View>

      <View style={styles.uploadCard}>
        <View style={styles.uploadHeader}>
          <View>
            <Text style={styles.eyebrow}>Crie algo</Text>
            <Text style={styles.uploadTitle}>Publicar um Reel</Text>
          </View>
          <Text style={styles.durationBadge}>● Até 90 s</Text>
        </View>

        <Pressable style={styles.filePicker} onPress={() => void pickVideo()}>
          <Text style={styles.uploadIcon}>＋</Text>
          <Text style={styles.filePickerText}>
            {selectedName ?? "Escolha seu vídeo"}
          </Text>
          <Text style={styles.filePickerHint}>
            Formato vertical recomendado • máximo de 90 segundos
          </Text>
        </Pressable>

        <TextInput
          style={styles.captionInput}
          value={caption}
          onChangeText={setCaption}
          placeholder="Escreva uma legenda..."
          placeholderTextColor="#71717A"
          maxLength={300}
        />

        <Pressable
          style={[
            styles.publishButton,
            uploading ? styles.buttonDisabled : null,
          ]}
          onPress={() => void handleUpload()}
          disabled={uploading}
        >
          <Text style={styles.publishButtonText}>
            {uploading ? "Publicando..." : "Publicar Reel"}
          </Text>
        </Pressable>

        {message ? <Text style={styles.message}>{message}</Text> : null}
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Text style={styles.feedTitle}>Para você</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.centerText}>Carregando os Reels...</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={reels}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Ainda não há Reels</Text>
          <Text style={styles.emptyText}>
            Publique o primeiro vídeo curto da comunidade.
          </Text>
        </View>
      }
      renderItem={({ item }) => <ReelCard reel={item} />}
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
  },
  centerText: {
    color: "#A1A1AA",
    fontSize: 15,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 32,
  },
  intro: {
    marginBottom: 20,
  },
  eyebrow: {
    color: "#C4B5FD",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    lineHeight: 34,
    marginTop: 8,
  },
  introText: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  uploadCard: {
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginBottom: 24,
    padding: 16,
  },
  uploadHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  uploadTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 4,
  },
  durationBadge: {
    color: "#C4B5FD",
    fontSize: 12,
    fontWeight: "700",
  },
  filePicker: {
    alignItems: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 12,
    marginTop: 16,
    paddingVertical: 20,
    paddingHorizontal: 12,
  },
  uploadIcon: {
    color: "#C4B5FD",
    fontSize: 28,
    fontWeight: "700",
  },
  filePickerText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 8,
    textAlign: "center",
  },
  filePickerHint: {
    color: "#A1A1AA",
    fontSize: 12,
    marginTop: 4,
    textAlign: "center",
  },
  captionInput: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    color: "#FFFFFF",
    fontSize: 15,
    marginTop: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  publishButton: {
    alignItems: "center",
    backgroundColor: "#7C3AED",
    borderRadius: 12,
    marginTop: 12,
    paddingVertical: 12,
  },
  publishButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  message: {
    color: "#DDD6FE",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
    textAlign: "center",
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
  feedTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
  },
  card: {
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 16,
  },
  video: {
    width: "100%",
    aspectRatio: 9 / 14,
    backgroundColor: "#000000",
  },
  cardBody: {
    padding: 14,
  },
  caption: {
    color: "#FFFFFF",
    fontSize: 15,
    lineHeight: 22,
  },
  date: {
    color: "#71717A",
    fontSize: 12,
    marginTop: 6,
  },
  hint: {
    color: "#71717A",
    fontSize: 12,
    marginTop: 4,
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
});
