import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Life24Colors, Life24Radii } from "@/constants/life24-theme";
import { supabase } from "@/lib/supabase/client";
import {
  MENSAGEM_TABELAS_AUSENTES,
  ROTULO_PAGAMENTO,
  ROTULO_STATUS,
  formatarBRL,
  linkLiveDoProduto,
  localDoAnuncio,
  type Listing,
  type ListingStatus,
  type Order,
} from "@/lib/marketplace";

type Aba = "anuncios" | "pedidos";

export default function MarketplaceMeusScreen() {
  const params = useLocalSearchParams<{ aba?: string }>();
  const [aba, setAba] = useState<Aba>(
    params.aba === "pedidos" ? "pedidos" : "anuncios",
  );

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [meusAnuncios, setMeusAnuncios] = useState<Listing[]>([]);
  const [compras, setCompras] = useState<Order[]>([]);
  const [vendas, setVendas] = useState<Order[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [liveWarning, setLiveWarning] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUserId(user?.id ?? null);
      setCheckingAuth(false);
      if (!user) return;

      const [anunciosRes, comprasRes, vendasRes] = await Promise.all([
        supabase
          .from("marketplace_listings")
          .select("*")
          .eq("seller_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("marketplace_orders")
          .select("*")
          .eq("buyer_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("marketplace_orders")
          .select("*")
          .eq("seller_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

      if (anunciosRes.error || comprasRes.error || vendasRes.error) {
        setLoadError(MENSAGEM_TABELAS_AUSENTES);
        setMeusAnuncios([]);
        setCompras([]);
        setVendas([]);
        return;
      }
      setLoadError(null);
      setMeusAnuncios((anunciosRes.data ?? []) as Listing[]);
      setCompras((comprasRes.data ?? []) as Order[]);
      setVendas((vendasRes.data ?? []) as Order[]);
    } catch {
      setCheckingAuth(false);
      setLoadError(MENSAGEM_TABELAS_AUSENTES);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function mudarStatus(listing: Listing, status: ListingStatus) {
    setBusyId(listing.id);
    try {
      const { error } = await supabase
        .from("marketplace_listings")
        .update({ status })
        .eq("id", listing.id);
      if (error) {
        Alert.alert(
          "Não foi possível atualizar",
          `Tente novamente. (${error.message})`,
        );
        return;
      }
      setMeusAnuncios((atuais) =>
        atuais.map((item) =>
          item.id === listing.id ? { ...item, status } : item,
        ),
      );
    } finally {
      setBusyId(null);
    }
  }

  async function venderAoVivo(listing: Listing) {
    const { url, configurado } = linkLiveDoProduto(listing.id);
    setLiveWarning(
      configurado
        ? null
        : "A URL do site ainda não foi configurada (EXPO_PUBLIC_LIFE24_WEB_URL). " +
            "Compartilhando só o caminho da live por enquanto.",
    );
    try {
      await Share.share({
        message: `Estou vendendo "${listing.title}" ao vivo no LIFE24h! Assista e compre: ${url}`,
      });
    } catch {
      // Usuário cancelou o compartilhamento; nada a fazer.
    }
  }

  if (checkingAuth) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Life24Colors.violetSoft} />
        <Text style={styles.centerText}>Carregando...</Text>
      </View>
    );
  }

  if (!userId) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerTitle}>Entre na sua conta</Text>
        <Text style={styles.centerText}>
          Você precisa estar logado para ver seus anúncios e pedidos.
        </Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryButtonText}>Ir para o login</Text>
        </Pressable>
        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.back()}
        >
          <Text style={styles.secondaryButtonText}>Voltar</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void load(true)}
          tintColor={Life24Colors.violetSoft}
        />
      }
    >
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backButtonText}>← Voltar</Text>
      </Pressable>

      <Text style={styles.title}>Marketplace</Text>

      <View style={styles.tabsRow}>
        <Pressable
          style={[styles.tab, aba === "anuncios" ? styles.tabActive : null]}
          onPress={() => setAba("anuncios")}
        >
          <Text
            style={[
              styles.tabText,
              aba === "anuncios" ? styles.tabTextActive : null,
            ]}
          >
            Meus anúncios
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tab, aba === "pedidos" ? styles.tabActive : null]}
          onPress={() => setAba("pedidos")}
        >
          <Text
            style={[
              styles.tabText,
              aba === "pedidos" ? styles.tabTextActive : null,
            ]}
          >
            Pedidos
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.empty}>
          <ActivityIndicator size="large" color={Life24Colors.violetSoft} />
          <Text style={styles.emptyText}>Carregando...</Text>
        </View>
      ) : loadError ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Marketplace indisponível</Text>
          <Text style={styles.emptyText}>{loadError}</Text>
        </View>
      ) : aba === "anuncios" ? (
        <View style={styles.section}>
          <Pressable
            style={styles.createButton}
            onPress={() => router.push("/marketplace-novo" as never)}
          >
            <Text style={styles.createButtonText}>+ Criar anúncio</Text>
          </Pressable>

          {liveWarning ? (
            <Text style={styles.warningText}>{liveWarning}</Text>
          ) : null}

          {meusAnuncios.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Nenhum anúncio ainda</Text>
              <Text style={styles.emptyText}>
                Crie seu primeiro anúncio em 1 minuto e venda para a
                comunidade, inclusive ao vivo com os óculos.
              </Text>
            </View>
          ) : (
            meusAnuncios.map((listing) => {
              const foto = listing.image_urls?.[0];
              const local = localDoAnuncio(listing);
              const busy = busyId === listing.id;
              return (
                <View key={listing.id} style={styles.card}>
                  <Pressable
                    style={styles.cardTop}
                    onPress={() =>
                      router.push(
                        `/marketplace-detalhe?id=${listing.id}` as never,
                      )
                    }
                  >
                    {foto ? (
                      <Image
                        source={{ uri: foto }}
                        style={styles.thumb}
                        contentFit="cover"
                      />
                    ) : (
                      <View style={[styles.thumb, styles.noPhoto]}>
                        <Text style={styles.noPhotoText}>Sem foto</Text>
                      </View>
                    )}
                    <View style={styles.cardInfo}>
                      <Text style={styles.cardTitle} numberOfLines={2}>
                        {listing.title}
                      </Text>
                      <Text style={styles.cardPrice}>
                        {formatarBRL(listing.price_cents)}
                      </Text>
                      <Text style={styles.cardMeta}>
                        {listing.condition}
                        {local ? ` · ${local}` : ""}
                      </Text>
                      <Text
                        style={[
                          styles.statusBadge,
                          listing.status === "ativo"
                            ? styles.statusAtivo
                            : listing.status === "vendido"
                              ? styles.statusVendido
                              : styles.statusPausado,
                        ]}
                      >
                        {ROTULO_STATUS[listing.status]}
                      </Text>
                    </View>
                  </Pressable>

                  <View style={styles.cardActions}>
                    {listing.status === "ativo" ? (
                      <Pressable
                        style={styles.actionButton}
                        disabled={busy}
                        onPress={() => void mudarStatus(listing, "pausado")}
                      >
                        <Text style={styles.actionButtonText}>Pausar</Text>
                      </Pressable>
                    ) : listing.status === "pausado" ? (
                      <Pressable
                        style={styles.actionButton}
                        disabled={busy}
                        onPress={() => void mudarStatus(listing, "ativo")}
                      >
                        <Text style={styles.actionButtonText}>Reativar</Text>
                      </Pressable>
                    ) : null}
                    {listing.status !== "vendido" ? (
                      <Pressable
                        style={styles.actionButton}
                        disabled={busy}
                        onPress={() => void mudarStatus(listing, "vendido")}
                      >
                        <Text style={styles.actionButtonText}>
                          Marcar vendido
                        </Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        style={styles.actionButton}
                        disabled={busy}
                        onPress={() => void mudarStatus(listing, "ativo")}
                      >
                        <Text style={styles.actionButtonText}>Reativar</Text>
                      </Pressable>
                    )}
                    <Pressable
                      style={[styles.actionButton, styles.liveButton]}
                      onPress={() => void venderAoVivo(listing)}
                    >
                      <Text style={styles.liveButtonText}>Vender ao vivo</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </View>
      ) : (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Minhas compras</Text>
          {compras.length === 0 ? (
            <Text style={styles.emptyText}>
              Nenhuma compra ainda. Os pedidos de teste que você fizer
              aparecem aqui.
            </Text>
          ) : (
            compras.map((order) => (
              <OrderCard key={order.id} order={order} papel="compra" />
            ))
          )}

          <Text style={[styles.sectionTitle, styles.sectionTitleSpaced]}>
            Minhas vendas
          </Text>
          {vendas.length === 0 ? (
            <Text style={styles.emptyText}>
              Nenhuma venda ainda. Quando alguém comprar um anúncio seu, o
              pedido aparece aqui.
            </Text>
          ) : (
            vendas.map((order) => (
              <OrderCard key={order.id} order={order} papel="venda" />
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

function OrderCard({
  order,
  papel,
}: {
  order: Order;
  papel: "compra" | "venda";
}) {
  const data = new Date(order.created_at).toLocaleDateString("pt-BR");
  return (
    <View style={styles.card}>
      <View style={styles.orderHeader}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {order.listing_title}
        </Text>
        {order.is_test ? <Text style={styles.testBadge}>Teste</Text> : null}
      </View>
      <Text style={styles.cardMeta}>
        {data} · {ROTULO_PAGAMENTO[order.payment_method]} ·{" "}
        {order.status === "teste_criado" ? "Pedido de teste criado" : order.status}
      </Text>
      <View style={styles.divisionRow}>
        <Text style={styles.divisionLabel}>Produto</Text>
        <Text style={styles.divisionValue}>
          {formatarBRL(order.amount_cents)}
        </Text>
      </View>
      <View style={styles.divisionRow}>
        <Text style={styles.divisionLabel}>
          Taxa LIFE24h ({order.fee_percent}%)
        </Text>
        <Text style={styles.divisionValue}>
          {formatarBRL(order.platform_fee_cents)}
        </Text>
      </View>
      <View style={styles.divisionRow}>
        <Text style={styles.divisionLabel}>
          {papel === "venda" ? "Você recebe" : "Vendedor recebe"}
        </Text>
        <Text style={[styles.divisionValue, styles.divisionHighlight]}>
          {formatarBRL(order.seller_amount_cents)}
        </Text>
      </View>
    </View>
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
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: Life24Colors.background,
    paddingHorizontal: 24,
  },
  centerTitle: {
    color: Life24Colors.text,
    fontSize: 22,
    fontWeight: "800",
  },
  centerText: {
    color: Life24Colors.textSecondary,
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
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
  title: {
    color: Life24Colors.text,
    fontSize: 28,
    fontWeight: "800",
  },
  tabsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 18,
    marginBottom: 18,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Life24Colors.borderStrong,
    borderRadius: Life24Radii.pill,
    paddingVertical: 10,
  },
  tabActive: {
    backgroundColor: Life24Colors.violet,
    borderColor: Life24Colors.violet,
  },
  tabText: {
    color: Life24Colors.textBody,
    fontSize: 15,
    fontWeight: "700",
  },
  tabTextActive: {
    color: Life24Colors.text,
  },
  section: {
    gap: 14,
  },
  sectionTitle: {
    color: Life24Colors.text,
    fontSize: 18,
    fontWeight: "800",
  },
  sectionTitleSpaced: {
    marginTop: 14,
  },
  createButton: {
    alignSelf: "flex-start",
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
  warningText: {
    color: Life24Colors.warning,
    fontSize: 13,
    lineHeight: 18,
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.035)",
    borderWidth: 1,
    borderColor: Life24Colors.border,
    borderRadius: Life24Radii.lg,
    padding: 14,
  },
  cardTop: {
    flexDirection: "row",
    gap: 12,
  },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: Life24Radii.md,
    backgroundColor: Life24Colors.surfaceElevated,
  },
  noPhoto: {
    alignItems: "center",
    justifyContent: "center",
  },
  noPhotoText: {
    color: Life24Colors.textDim,
    fontSize: 12,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    flex: 1,
    color: Life24Colors.text,
    fontSize: 16,
    fontWeight: "700",
    lineHeight: 21,
  },
  cardPrice: {
    color: Life24Colors.text,
    fontSize: 17,
    fontWeight: "800",
    marginTop: 4,
  },
  cardMeta: {
    color: Life24Colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  statusBadge: {
    alignSelf: "flex-start",
    borderRadius: Life24Radii.pill,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 8,
  },
  statusAtivo: {
    backgroundColor: "rgba(134, 239, 172, 0.15)",
    color: Life24Colors.success,
  },
  statusPausado: {
    backgroundColor: "rgba(252, 211, 77, 0.15)",
    color: Life24Colors.warning,
  },
  statusVendido: {
    backgroundColor: Life24Colors.surfaceElevated,
    color: Life24Colors.textSecondary,
  },
  cardActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
  },
  actionButton: {
    borderWidth: 1,
    borderColor: Life24Colors.borderStrong,
    borderRadius: Life24Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  actionButtonText: {
    color: Life24Colors.textBody,
    fontSize: 13,
    fontWeight: "700",
  },
  liveButton: {
    backgroundColor: "rgba(139, 92, 246, 0.18)",
    borderColor: "rgba(139, 92, 246, 0.45)",
  },
  liveButtonText: {
    color: Life24Colors.violetText,
    fontSize: 13,
    fontWeight: "700",
  },
  orderHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  testBadge: {
    backgroundColor: "rgba(252, 211, 77, 0.15)",
    borderRadius: Life24Radii.pill,
    color: Life24Colors.warning,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  divisionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 8,
  },
  divisionLabel: {
    color: Life24Colors.textSecondary,
    fontSize: 14,
  },
  divisionValue: {
    color: Life24Colors.textBody,
    fontSize: 14,
    fontWeight: "600",
  },
  divisionHighlight: {
    color: Life24Colors.success,
    fontWeight: "800",
  },
  empty: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 32,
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
  },
  primaryButton: {
    backgroundColor: Life24Colors.violet,
    borderRadius: Life24Radii.md,
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  primaryButtonText: {
    color: Life24Colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: Life24Colors.borderStrong,
    borderRadius: Life24Radii.md,
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  secondaryButtonText: {
    color: Life24Colors.textBody,
    fontSize: 15,
    fontWeight: "700",
  },
});
