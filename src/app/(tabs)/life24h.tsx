import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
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
import { supabase } from "@/lib/supabase/client";

type PostComPerfil = {
  id: string;
  content: string | null;
  image_url: string | null;
  created_at: string;
  user_id: string;
  profiles: {
    username: string;
    full_name?: string;
  } | null;
};

const passos = [
  {
    numero: "1",
    titulo: "Abra o app no iPhone",
    texto: "Entre na sua conta do LIFE24h no app life24-mobile.",
  },
  {
    numero: "2",
    titulo: "Conecte os óculos Ray-Ban Meta",
    texto: "Ligue o Bluetooth, abra o app Meta AI e pareie os óculos Gen 2.",
  },
  {
    numero: "3",
    titulo: "Toque em Entrar ao vivo",
    texto: "O canal aparece aqui, nesta aba, para todo mundo assistir.",
  },
];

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

export default function Life24hScreen() {
  const router = useRouter();
  const [momentos, setMomentos] = useState<PostComPerfil[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMomentos = useCallback(async () => {
    setError(null);
    const { data, error: queryError } = await supabase
      .from("posts")
      .select(
        "id, content, image_url, created_at, user_id, profiles (username, full_name)",
      )
      .order("created_at", { ascending: false })
      .limit(12);

    if (queryError) {
      setError("Não foi possível carregar os últimos momentos. Tente novamente.");
      return;
    }

    const comFoto = ((data ?? []) as unknown as PostComPerfil[]).filter(
      (post) => post.image_url,
    );
    setMomentos(comFoto);
  }, []);

  useEffect(() => {
    void loadMomentos().finally(() => setLoading(false));
  }, [loadMomentos]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadMomentos();
    setRefreshing(false);
  }

  const header = (
    <View>
      <View style={styles.hero}>
        <Text style={styles.heroBadge}>● AO VIVO</Text>
        <Text style={styles.heroKicker}>Canais ao vivo com Ray-Ban Meta</Text>
        <Text style={styles.heroTitle}>LIFE24h</Text>
        <Text style={styles.heroText}>
          A vida acontece ao vivo, 24 horas por dia. Quem está com os óculos
          Ray-Ban Meta transmite direto da câmera dos óculos, e quem está
          aqui assiste em tempo real.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Ao vivo agora</Text>
        <Text style={styles.sectionSubtitle}>
          Canais transmitindo neste momento
        </Text>
        <View style={styles.liveEmpty}>
          <Text style={styles.liveEmptyDot}>●</Text>
          <Text style={styles.liveEmptyTitle}>
            Nenhum canal ao vivo no momento
          </Text>
          <Text style={styles.liveEmptyText}>
            Quando alguém entrar ao vivo, o vídeo aparece aqui. A transmissão
            começa no app do iPhone.
          </Text>
          <Text style={styles.liveEmptyNote}>
            O ao vivo com a câmera do iPhone já funciona — o vídeo aparece na
            página Life24h da web. O ao vivo pelos óculos vem depois.
          </Text>
          <Pressable
            style={styles.liveButton}
            onPress={() => router.push("/ao-vivo")}
            accessibilityRole="button"
            accessibilityLabel="Entrar ao vivo"
          >
            <Text style={styles.liveButtonText}>Entrar ao vivo</Text>
          </Pressable>
          <Pressable
            style={styles.glassesButton}
            onPress={() => router.push("/oculos")}
            accessibilityRole="button"
            accessibilityLabel="Ver câmera dos óculos"
          >
            <Text style={styles.glassesButtonText}>
              Ver câmera dos óculos
            </Text>
          </Pressable>
          <Text style={styles.glassesNote}>
            Prévia local, só no app — ainda não vai ao vivo.
          </Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Como entrar ao vivo</Text>
        <Text style={styles.sectionSubtitle}>
          Três passos para transmitir com os óculos
        </Text>
        {passos.map((passo) => (
          <View key={passo.numero} style={styles.step}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>{passo.numero}</Text>
            </View>
            <View style={styles.stepBody}>
              <Text style={styles.stepTitle}>{passo.titulo}</Text>
              <Text style={styles.stepText}>{passo.texto}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.momentsHeader}>
        <Text style={styles.momentsKicker}>Comunidade</Text>
        <Text style={styles.sectionTitle}>Últimos momentos</Text>
        <Text style={styles.sectionSubtitle}>
          As fotos mais recentes publicadas no feed
        </Text>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => void loadMomentos()}
          >
            <Text style={styles.retryButtonText}>Tentar novamente</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.centerText}>Carregando o Life24h...</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={momentos}
      keyExtractor={(item) => item.id}
      numColumns={2}
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
      contentContainerStyle={styles.list}
      columnWrapperStyle={styles.row}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>
            Ainda não há momentos publicados
          </Text>
          <Text style={styles.emptyText}>
            Publique uma foto no feed do app ou da web e ela aparece aqui.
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
          <View style={styles.cardBody}>
            <Text style={styles.cardName} numberOfLines={1}>
              {item.profiles?.full_name ||
                item.profiles?.username ||
                "Pessoa"}
            </Text>
            {item.content ? (
              <Text style={styles.cardCaption} numberOfLines={2}>
                {item.content}
              </Text>
            ) : null}
            <Text style={styles.cardDate}>
              {formatDate(item.created_at)}
            </Text>
          </View>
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
  row: {
    gap: 12,
  },
  hero: {
    backgroundColor: "#241348",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(196, 181, 253, 0.2)",
    padding: 24,
    marginBottom: 24,
  },
  heroBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(239, 68, 68, 0.2)",
    borderRadius: 999,
    color: "#FCA5A5",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    overflow: "hidden",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  heroKicker: {
    color: "#DDD6FE",
    fontSize: 14,
    fontWeight: "500",
    marginTop: 16,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: 0.5,
    marginTop: 4,
  },
  heroText: {
    color: "#D4D4D8",
    fontSize: 14,
    lineHeight: 22,
    marginTop: 10,
  },
  section: {
    backgroundColor: "#11111a",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    padding: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
  sectionSubtitle: {
    color: "#A1A1AA",
    fontSize: 13,
    marginTop: 4,
  },
  liveEmpty: {
    alignItems: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 16,
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  liveEmptyDot: {
    color: "#EF4444",
    fontSize: 24,
  },
  liveEmptyTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    marginTop: 8,
    textAlign: "center",
  },
  liveEmptyText: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
    textAlign: "center",
  },
  liveEmptyNote: {
    color: "#71717A",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 10,
    textAlign: "center",
  },
  liveButton: {
    alignItems: "center",
    backgroundColor: "#DC2626",
    borderRadius: 999,
    marginTop: 16,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  liveButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  glassesButton: {
    alignItems: "center",
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: "#8B5CF6",
    borderRadius: 999,
    marginTop: 12,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  glassesButtonText: {
    color: "#DDD6FE",
    fontSize: 15,
    fontWeight: "800",
  },
  glassesNote: {
    color: "#71717A",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
    textAlign: "center",
  },
  step: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    marginTop: 12,
    padding: 14,
  },
  stepNumber: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderRadius: 12,
    height: 40,
    width: 40,
  },
  stepNumberText: {
    color: "#DDD6FE",
    fontSize: 18,
    fontWeight: "800",
  },
  stepBody: {
    flex: 1,
  },
  stepTitle: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  stepText: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 2,
  },
  momentsHeader: {
    marginBottom: 16,
  },
  momentsKicker: {
    color: "#C4B5FD",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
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
  retryButton: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    borderRadius: 10,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  card: {
    flex: 1,
    backgroundColor: "#11111a",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 12,
  },
  photo: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#1F1F28",
  },
  cardBody: {
    padding: 12,
  },
  cardName: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  cardCaption: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  cardDate: {
    color: "#71717A",
    fontSize: 12,
    marginTop: 8,
  },
  empty: {
    alignItems: "center",
    paddingHorizontal: 24,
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
