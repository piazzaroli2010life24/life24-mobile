import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { Life24Colors, Life24Radii } from "@/constants/life24-theme";
import { supabase } from "@/lib/supabase/client";
import {
  MENSAGEM_TABELAS_AUSENTES,
  ROTULO_PAGAMENTO,
  ROTULO_STATUS,
  TAXAS,
  calcularDivisao,
  formatarBRL,
  linkLiveDoProduto,
  localDoAnuncio,
  type Listing,
  type PaymentMethod,
} from "@/lib/marketplace";

export default function MarketplaceDetalheScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === "string" ? params.id : "";

  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("pix");
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);
  const [bought, setBought] = useState(false);
  const [liveWarning, setLiveWarning] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUserId(user?.id ?? null);

      if (!id) {
        setLoadError("Anúncio não informado.");
        return;
      }

      const { data, error } = await supabase
        .from("marketplace_listings")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) {
        setLoadError(MENSAGEM_TABELAS_AUSENTES);
        return;
      }
      if (!data) {
        setLoadError("Este anúncio não existe mais ou não está ativo.");
        return;
      }
      setListing(data as Listing);

      if (user) {
        const { data: fav } = await supabase
          .from("marketplace_favorites")
          .select("listing_id")
          .eq("user_id", user.id)
          .eq("listing_id", id)
          .maybeSingle();
        setIsFavorite(Boolean(fav));
      }
    } catch {
      setLoadError(MENSAGEM_TABELAS_AUSENTES);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleFavorite() {
    if (!listing) return;
    if (!userId) {
      Alert.alert(
        "Entre na sua conta",
        "Você precisa estar logado para favoritar.",
        [
          { text: "Agora não", style: "cancel" },
          { text: "Ir para o login", onPress: () => router.push("/login") },
        ],
      );
      return;
    }
    setFavoriteBusy(true);
    try {
      if (isFavorite) {
        const { error } = await supabase
          .from("marketplace_favorites")
          .delete()
          .eq("user_id", userId)
          .eq("listing_id", listing.id);
        if (!error) setIsFavorite(false);
      } else {
        const { error } = await supabase
          .from("marketplace_favorites")
          .insert({ user_id: userId, listing_id: listing.id });
        if (!error) setIsFavorite(true);
      }
    } finally {
      setFavoriteBusy(false);
    }
  }

  async function venderAoVivo() {
    if (!listing) return;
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

  async function confirmarCompraTeste() {
    if (!listing) return;
    if (!userId) {
      router.push("/login");
      return;
    }
    setBuyError(null);
    setBuying(true);
    try {
      const divisao = calcularDivisao(listing.price_cents, method);
      const { error } = await supabase.from("marketplace_orders").insert({
        listing_id: listing.id,
        listing_title: listing.title,
        buyer_id: userId,
        seller_id: listing.seller_id,
        amount_cents: listing.price_cents,
        shipping_cents: 0,
        platform_fee_cents: divisao.feeCents,
        seller_amount_cents: divisao.sellerCents,
        fee_percent: divisao.feePercent,
        payment_method: method,
        status: "teste_criado",
        is_test: true,
      });
      if (error) {
        setBuyError(
          `Não foi possível criar o pedido de teste: ${error.message}`,
        );
        return;
      }
      setBought(true);
    } catch {
      setBuyError("Não foi possível criar o pedido de teste. Tente de novo.");
    } finally {
      setBuying(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Life24Colors.violetSoft} />
        <Text style={styles.centerText}>Carregando anúncio...</Text>
      </View>
    );
  }

  if (!listing) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerTitle}>Ops</Text>
        <Text style={styles.centerText}>
          {loadError ?? "Anúncio não encontrado."}
        </Text>
        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Voltar</Text>
        </Pressable>
      </View>
    );
  }

  const isOwn = Boolean(userId) && listing.seller_id === userId;
  const foto = listing.image_urls?.[0];
  const local = localDoAnuncio(listing);
  const divisao = calcularDivisao(listing.price_cents, method);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backButtonText}>← Voltar</Text>
      </Pressable>

      {foto ? (
        <Image
          source={{ uri: foto }}
          style={styles.photo}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View style={[styles.photo, styles.noPhoto]}>
          <Text style={styles.noPhotoText}>Sem foto</Text>
        </View>
      )}

      <View style={styles.titleRow}>
        <Text style={styles.title}>{listing.title}</Text>
        <Pressable
          onPress={() => void toggleFavorite()}
          disabled={favoriteBusy}
          accessibilityRole="button"
          accessibilityLabel={
            isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos"
          }
          style={styles.favoriteButton}
        >
          <Text
            style={[
              styles.favoriteIcon,
              isFavorite ? styles.favoriteIconActive : null,
            ]}
          >
            {isFavorite ? "♥" : "♡"}
          </Text>
        </Pressable>
      </View>

      {listing.is_demo ? (
        <Text style={styles.demoBadge}>Demonstração</Text>
      ) : null}
      {listing.status !== "ativo" ? (
        <Text style={styles.statusBadge}>
          Status: {ROTULO_STATUS[listing.status]}
        </Text>
      ) : null}

      <Text style={styles.price}>{formatarBRL(listing.price_cents)}</Text>
      <Text style={styles.meta}>
        {listing.category} · {listing.condition}
        {local ? ` · ${local}` : ""}
      </Text>
      <Text style={styles.meta}>Vendedor: {listing.seller_name}</Text>

      {listing.description ? (
        <Text style={styles.description}>{listing.description}</Text>
      ) : null}

      {isOwn ? (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Este anúncio é seu</Text>
          <Text style={styles.panelText}>
            Você não pode comprar o próprio anúncio. Compartilhe o link da
            live com este produto fixado e venda ao vivo, mostrando o produto
            com os óculos.
          </Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() => void venderAoVivo()}
          >
            <Text style={styles.primaryButtonText}>Vender ao vivo</Text>
          </Pressable>
          {liveWarning ? (
            <Text style={styles.warningText}>{liveWarning}</Text>
          ) : null}
          <Pressable
            style={styles.secondaryButton}
            onPress={() =>
              router.push("/marketplace-meus?aba=anuncios" as never)
            }
          >
            <Text style={styles.secondaryButtonText}>Meus anúncios</Text>
          </Pressable>
        </View>
      ) : bought ? (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Pedido de teste criado! 🎉</Text>
          <Text style={styles.panelText}>
            Nenhum dinheiro real foi movimentado. O pedido já aparece na sua
            lista de pedidos, com a divisão entre vendedor e LIFE24h.
          </Text>
          <Pressable
            style={styles.primaryButton}
            onPress={() =>
              router.push("/marketplace-meus?aba=pedidos" as never)
            }
          >
            <Text style={styles.primaryButtonText}>Ver meus pedidos</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryButton}
            onPress={() => router.back()}
          >
            <Text style={styles.secondaryButtonText}>
              Continuar no marketplace
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Comprar</Text>

          <View style={styles.methodRow}>
            {(Object.keys(TAXAS) as PaymentMethod[]).map((opcao) => (
              <Pressable
                key={opcao}
                style={[
                  styles.methodChip,
                  method === opcao ? styles.methodChipActive : null,
                ]}
                onPress={() => setMethod(opcao)}
              >
                <Text
                  style={[
                    styles.methodChipText,
                    method === opcao ? styles.methodChipTextActive : null,
                  ]}
                >
                  {ROTULO_PAGAMENTO[opcao]} · taxa {TAXAS[opcao]}%
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.divisionRow}>
            <Text style={styles.divisionLabel}>Produto</Text>
            <Text style={styles.divisionValue}>
              {formatarBRL(listing.price_cents)}
            </Text>
          </View>
          <View style={styles.divisionRow}>
            <Text style={styles.divisionLabel}>
              Taxa LIFE24h ({divisao.feePercent}%)
            </Text>
            <Text style={styles.divisionValue}>
              {formatarBRL(divisao.feeCents)}
            </Text>
          </View>
          <View style={styles.divisionRow}>
            <Text style={styles.divisionLabel}>Vendedor recebe</Text>
            <Text style={[styles.divisionValue, styles.divisionHighlight]}>
              {formatarBRL(divisao.sellerCents)}
            </Text>
          </View>

          <Text style={styles.testWarning}>
            Compra de teste — nenhum dinheiro real é movimentado.
          </Text>

          {buyError ? <Text style={styles.errorText}>{buyError}</Text> : null}

          {userId ? (
            <Pressable
              style={[styles.primaryButton, buying && styles.buttonDisabled]}
              onPress={() => void confirmarCompraTeste()}
              disabled={buying}
            >
              {buying ? (
                <ActivityIndicator color={Life24Colors.text} />
              ) : (
                <Text style={styles.primaryButtonText}>
                  Confirmar compra de teste
                </Text>
              )}
            </Pressable>
          ) : (
            <Pressable
              style={styles.primaryButton}
              onPress={() => router.push("/login")}
            >
              <Text style={styles.primaryButtonText}>
                Entrar para comprar
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </ScrollView>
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
  photo: {
    width: "100%",
    aspectRatio: 16 / 10,
    borderRadius: Life24Radii.lg,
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
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 16,
  },
  title: {
    flex: 1,
    color: Life24Colors.text,
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30,
  },
  favoriteButton: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  favoriteIcon: {
    color: Life24Colors.textSecondary,
    fontSize: 28,
  },
  favoriteIconActive: {
    color: Life24Colors.danger,
  },
  demoBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(252, 211, 77, 0.15)",
    borderRadius: Life24Radii.pill,
    color: Life24Colors.warning,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 10,
  },
  statusBadge: {
    alignSelf: "flex-start",
    backgroundColor: Life24Colors.surfaceElevated,
    borderRadius: Life24Radii.pill,
    color: Life24Colors.textBody,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 10,
  },
  price: {
    color: Life24Colors.text,
    fontSize: 30,
    fontWeight: "800",
    marginTop: 14,
  },
  meta: {
    color: Life24Colors.textSecondary,
    fontSize: 14,
    marginTop: 6,
  },
  description: {
    color: Life24Colors.textBody,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 16,
  },
  panel: {
    backgroundColor: Life24Colors.surface,
    borderWidth: 1,
    borderColor: Life24Colors.border,
    borderRadius: Life24Radii.lg,
    padding: 16,
    marginTop: 24,
  },
  panelTitle: {
    color: Life24Colors.text,
    fontSize: 18,
    fontWeight: "800",
  },
  panelText: {
    color: Life24Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  methodRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
    marginBottom: 14,
  },
  methodChip: {
    flex: 1,
    alignItems: "center",
    borderWidth: 1,
    borderColor: Life24Colors.borderStrong,
    borderRadius: Life24Radii.pill,
    paddingVertical: 10,
  },
  methodChipActive: {
    backgroundColor: Life24Colors.violet,
    borderColor: Life24Colors.violet,
  },
  methodChipText: {
    color: Life24Colors.textBody,
    fontSize: 14,
    fontWeight: "700",
  },
  methodChipTextActive: {
    color: Life24Colors.text,
  },
  divisionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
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
  testWarning: {
    color: Life24Colors.warning,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
    marginTop: 12,
    marginBottom: 14,
  },
  warningText: {
    color: Life24Colors.warning,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 10,
  },
  errorText: {
    color: Life24Colors.dangerSoft,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  primaryButton: {
    backgroundColor: Life24Colors.violet,
    borderRadius: Life24Radii.md,
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 20,
    marginTop: 8,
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
    marginTop: 12,
  },
  secondaryButtonText: {
    color: Life24Colors.textBody,
    fontSize: 15,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.7,
  },
});
