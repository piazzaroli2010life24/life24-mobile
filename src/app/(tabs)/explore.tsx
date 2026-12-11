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
import { Life24Colors } from "@/constants/life24-theme";
import { supabase } from "@/lib/supabase/client";

type Atalho = {
  icon: string;
  title: string;
  description: string;
  route: string;
};

const atalhos: Atalho[] = [
  {
    icon: "📺",
    title: "Life24h",
    description: "Canais ao vivo com os óculos Ray-Ban Meta.",
    route: "/(tabs)/life24h",
  },
  {
    icon: "👥",
    title: "Comunidades",
    description: "Encontre pessoas com os mesmos interesses.",
    route: "/(tabs)/comunidades",
  },
  {
    icon: "🎮",
    title: "Jogos",
    description: "Descubra jogos e veja quem está jogando.",
    route: "/(tabs)/jogos",
  },
  {
    icon: "🎬",
    title: "Reels",
    description: "Vídeos curtos de até 90 segundos.",
    route: "/(tabs)/reels",
  },
  {
    icon: "✨",
    title: "Stories",
    description: "Momentos que duram 24 ou 48 horas.",
    route: "/(tabs)/stories",
  },
  {
    icon: "🛍️",
    title: "Marketplace",
    description: "Anúncios e ofertas da comunidade.",
    route: "/marketplace",
  },
];

type Foto = {
  id: string;
  image_url: string;
};

export default function ExplorarScreen() {
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFotos = useCallback(async () => {
    setError(null);
    const { data, error: queryError } = await supabase
      .from("posts")
      .select("id, image_url")
      .order("created_at", { ascending: false })
      .limit(12);

    if (queryError) {
      setError("Não foi possível carregar as fotos. Tente novamente.");
      return;
    }

    const comFoto = ((data ?? []) as Foto[]).filter(
      (foto) => foto.image_url,
    );
    setFotos(comFoto);
  }, []);

  useEffect(() => {
    void loadFotos().finally(() => setLoading(false));
  }, [loadFotos]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadFotos();
    setRefreshing(false);
  }

  const header = (
    <View>
      <Text style={styles.kicker}>Descubra</Text>
      <Text style={styles.title}>Explorar</Text>
      <Text style={styles.subtitle}>
        Tudo o que a rede tem para você, em um só lugar.
      </Text>

      <View style={styles.atalhos}>
        {atalhos.map((atalho) => (
          <Pressable
            key={atalho.title}
            style={styles.atalhoCard}
            onPress={() => router.push(atalho.route as never)}
            accessibilityRole="button"
            accessibilityLabel={atalho.title}
          >
            <Text style={styles.atalhoIcon}>{atalho.icon}</Text>
            <View style={styles.atalhoBody}>
              <Text style={styles.atalhoTitle}>{atalho.title}</Text>
              <Text style={styles.atalhoDescription}>
                {atalho.description}
              </Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Fotos recentes da comunidade</Text>
      <Text style={styles.sectionSubtitle}>
        As últimas fotos publicadas no feed
      </Text>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => void loadFotos()}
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
        <ActivityIndicator size="large" color={Life24Colors.violetSoft} />
        <Text style={styles.centerText}>Carregando o Explorar...</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={fotos}
      keyExtractor={(item) => item.id}
      numColumns={2}
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={Life24Colors.violetSoft}
          colors={[Life24Colors.violetSoft]}
        />
      }
      contentContainerStyle={styles.list}
      columnWrapperStyle={styles.row}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Ainda não há fotos</Text>
          <Text style={styles.emptyText}>
            Quando alguém publicar uma foto no feed, ela aparece aqui.
          </Text>
        </View>
      }
      renderItem={({ item }) => (
        <Pressable
          style={styles.photoCard}
          onPress={() => router.push("/(tabs)")}
          accessibilityRole="button"
          accessibilityLabel="Ver foto no feed"
        >
          <Image
            source={{ uri: item.image_url }}
            style={styles.photo}
            contentFit="cover"
            transition={200}
          />
        </Pressable>
      )}
    />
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
    color: Life24Colors.textSecondary,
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
  kicker: {
    color: Life24Colors.violetKicker,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  title: {
    color: Life24Colors.text,
    fontSize: 28,
    fontWeight: "800",
    marginTop: 4,
  },
  subtitle: {
    color: Life24Colors.textSecondary,
    fontSize: 14,
    marginTop: 4,
  },
  atalhos: {
    marginTop: 20,
  },
  atalhoCard: {
    alignItems: "center",
    flexDirection: "row",
    gap: 14,
    backgroundColor: Life24Colors.surface,
    borderWidth: 1,
    borderColor: Life24Colors.border,
    borderRadius: 16,
    marginBottom: 12,
    padding: 16,
  },
  atalhoIcon: {
    fontSize: 24,
  },
  atalhoBody: {
    flex: 1,
  },
  atalhoTitle: {
    color: Life24Colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  atalhoDescription: {
    color: Life24Colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  chevron: {
    color: Life24Colors.textDim,
    fontSize: 22,
    fontWeight: "700",
  },
  sectionTitle: {
    color: Life24Colors.text,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 12,
  },
  sectionSubtitle: {
    color: Life24Colors.textSecondary,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 16,
  },
  errorBox: {
    backgroundColor: Life24Colors.dangerBackground,
    borderRadius: 12,
    marginBottom: 16,
    padding: 12,
  },
  errorText: {
    color: Life24Colors.dangerText,
    fontSize: 14,
    lineHeight: 20,
  },
  retryButton: {
    alignSelf: "flex-start",
    backgroundColor: Life24Colors.violet,
    borderRadius: 10,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  retryButtonText: {
    color: Life24Colors.text,
    fontSize: 13,
    fontWeight: "700",
  },
  photoCard: {
    flex: 1,
    backgroundColor: Life24Colors.surface,
    borderWidth: 1,
    borderColor: Life24Colors.border,
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 12,
  },
  photo: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: Life24Colors.surfaceElevated,
  },
  empty: {
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyTitle: {
    color: Life24Colors.text,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyText: {
    color: Life24Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    textAlign: "center",
  },
});
