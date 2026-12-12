import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { Life24Colors, Life24Radii } from "@/constants/life24-theme";
import { supabase } from "@/lib/supabase/client";
import {
  CATEGORIAS,
  MENSAGEM_TABELAS_AUSENTES,
  formatarBRL,
  localDoAnuncio,
  type Listing,
} from "@/lib/marketplace";

const TODAS = "Todos";

export default function MarketplaceScreen() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>(TODAS);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const firstLoad = useRef(true);
  const searchRef = useRef(search);
  searchRef.current = search;
  const categoryRef = useRef(category);
  categoryRef.current = category;

  const load = useCallback(
    async (busca: string, categoria: string, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      try {
        let query = supabase
          .from("marketplace_listings")
          .select("*")
          .eq("status", "ativo")
          .order("created_at", { ascending: false })
          .limit(100);

        const termo = busca.trim();
        if (termo) {
          const escapado = termo.replace(/[%_\\]/g, "\\$&");
          query = query.ilike("title", `%${escapado}%`);
        }
        if (categoria !== TODAS) {
          query = query.eq("category", categoria);
        }

        const { data, error } = await query;
        if (error) {
          setListings([]);
          setLoadError(MENSAGEM_TABELAS_AUSENTES);
          return;
        }
        setLoadError(null);
        setListings((data ?? []) as Listing[]);
      } catch {
        setListings([]);
        setLoadError(MENSAGEM_TABELAS_AUSENTES);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  // Busca/categoria com pequeno atraso para não consultar a cada tecla.
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      void load(search, category);
      return;
    }
    const timer = setTimeout(() => void load(search, category), 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, category]);

  // Ao voltar para a tela (ex.: depois de criar um anúncio), recarrega.
  useFocusEffect(
    useCallback(() => {
      if (!firstLoad.current) void load(searchRef.current, categoryRef.current);
    }, [load]),
  );

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={listings}
      keyExtractor={(item) => item.id}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load(search, category, true)}
          tintColor={Life24Colors.violetSoft}
        />
      }
      ListHeaderComponent={
        <View>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>← Voltar</Text>
          </Pressable>

          <Text style={styles.kicker}>Compre e venda com a comunidade</Text>
          <Text style={styles.title}>Marketplace</Text>
          <Text style={styles.subtitle}>
            Taxa de só 5% no Pix e 9% no cartão. Anuncie em 1 minuto e venda
            ao vivo com os óculos.
          </Text>

          <View style={styles.actionsRow}>
            <Pressable
              style={styles.createButton}
              onPress={() => router.push("/marketplace-novo" as never)}
            >
              <Text style={styles.createButtonText}>+ Criar anúncio</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryButton}
              onPress={() =>
                router.push("/marketplace-meus?aba=anuncios" as never)
              }
            >
              <Text style={styles.secondaryButtonText}>Meus anúncios</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryButton}
              onPress={() =>
                router.push("/marketplace-meus?aba=pedidos" as never)
              }
            >
              <Text style={styles.secondaryButtonText}>Pedidos</Text>
            </Pressable>
          </View>

          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar produtos..."
            placeholderTextColor={Life24Colors.textDim}
            accessibilityLabel="Buscar produtos"
            returnKeyType="search"
            onSubmitEditing={() => void load(search, category)}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.categories}
            contentContainerStyle={styles.categoriesContent}
          >
            {[TODAS, ...CATEGORIAS].map((item) => (
              <Pressable
                key={item}
                style={[
                  styles.categoryChip,
                  category === item ? styles.categoryChipActive : null,
                ]}
                onPress={() => setCategory(item)}
              >
                <Text
                  style={[
                    styles.categoryChipText,
                    category === item ? styles.categoryChipTextActive : null,
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <View style={styles.empty}>
            <ActivityIndicator size="large" color={Life24Colors.violetSoft} />
            <Text style={styles.emptyText}>Carregando anúncios...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Marketplace indisponível</Text>
            <Text style={styles.emptyText}>{loadError}</Text>
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nenhum anúncio encontrado</Text>
            <Text style={styles.emptyText}>
              Tente outra busca ou outra categoria — ou seja o primeiro a
              anunciar.
            </Text>
          </View>
        )
      }
      renderItem={({ item }) => {
        const foto = item.image_urls?.[0];
        const local = localDoAnuncio(item);
        return (
          <Pressable
            style={styles.card}
            onPress={() =>
              router.push(`/marketplace-detalhe?id=${item.id}` as never)
            }
          >
            {foto ? (
              <Image
                source={{ uri: foto }}
                style={styles.productImage}
                contentFit="cover"
                transition={200}
              />
            ) : (
              <View style={[styles.productImage, styles.noPhoto]}>
                <Text style={styles.noPhotoText}>Sem foto</Text>
              </View>
            )}
            {item.is_demo ? (
              <Text style={styles.badge}>Demonstração</Text>
            ) : null}
            <View style={styles.cardBody}>
              <Text style={styles.cardCategory}>{item.category}</Text>
              <Text style={styles.cardName} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.price}>{formatarBRL(item.price_cents)}</Text>
              <Text style={styles.meta}>
                {item.condition}
                {local ? ` · ${local}` : ""}
              </Text>
              <Text style={styles.meta}>Vendedor: {item.seller_name}</Text>
              <View style={styles.viewButton}>
                <Text style={styles.viewButtonText}>Ver produto</Text>
              </View>
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Life24Colors.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 32,
    gap: 16,
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 16,
  },
  backButtonText: {
    color: Life24Colors.violetKicker,
    fontSize: 14,
    fontWeight: "600",
  },
  kicker: {
    color: Life24Colors.violetKicker,
    fontSize: 14,
  },
  title: {
    color: Life24Colors.text,
    fontSize: 30,
    fontWeight: "800",
    marginTop: 4,
  },
  subtitle: {
    color: Life24Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 16,
  },
  createButton: {
    backgroundColor: Life24Colors.violet,
    borderRadius: Life24Radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  createButtonText: {
    color: Life24Colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: Life24Colors.borderStrong,
    borderRadius: Life24Radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  secondaryButtonText: {
    color: Life24Colors.textBody,
    fontSize: 14,
    fontWeight: "700",
  },
  search: {
    backgroundColor: Life24Colors.inputBackground,
    borderWidth: 1,
    borderColor: Life24Colors.border,
    borderRadius: Life24Radii.md,
    color: Life24Colors.text,
    fontSize: 15,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  categories: {
    marginTop: 16,
  },
  categoriesContent: {
    gap: 8,
    paddingRight: 16,
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: Life24Colors.border,
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: Life24Radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  categoryChipActive: {
    backgroundColor: Life24Colors.text,
    borderColor: Life24Colors.text,
  },
  categoryChipText: {
    color: "#D4D4D8",
    fontSize: 14,
  },
  categoryChipTextActive: {
    color: "#111827",
    fontWeight: "700",
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.035)",
    borderWidth: 1,
    borderColor: Life24Colors.border,
    borderRadius: Life24Radii.lg,
    overflow: "hidden",
  },
  productImage: {
    width: "100%",
    aspectRatio: 16 / 10,
    backgroundColor: Life24Colors.surfaceElevated,
  },
  noPhoto: {
    alignItems: "center",
    justifyContent: "center",
  },
  noPhotoText: {
    color: Life24Colors.textDim,
    fontSize: 14,
  },
  badge: {
    position: "absolute",
    top: 12,
    left: 12,
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    borderRadius: Life24Radii.pill,
    color: Life24Colors.warning,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cardBody: {
    padding: 16,
  },
  cardCategory: {
    color: Life24Colors.violetKicker,
    fontSize: 12,
    fontWeight: "700",
  },
  cardName: {
    color: Life24Colors.text,
    fontSize: 17,
    fontWeight: "700",
    marginTop: 4,
  },
  price: {
    color: Life24Colors.text,
    fontSize: 20,
    fontWeight: "800",
    marginTop: 8,
  },
  meta: {
    color: Life24Colors.textSecondary,
    fontSize: 12,
    marginTop: 6,
  },
  viewButton: {
    alignItems: "center",
    backgroundColor: "rgba(139, 92, 246, 0.15)",
    borderRadius: 10,
    marginTop: 14,
    paddingVertical: 10,
  },
  viewButtonText: {
    color: Life24Colors.violetText,
    fontSize: 14,
    fontWeight: "700",
  },
  empty: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 40,
    paddingHorizontal: 16,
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
    lineHeight: 20,
    textAlign: "center",
  },
});
