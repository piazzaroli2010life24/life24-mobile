import { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";

type Product = {
  name: string;
  category: string;
  price: string;
  oldPrice: string;
  condition: string;
  location: string;
  image: string;
  badge: string;
};

const products: Product[] = [
  {
    name: "Fone sem fio Pulse",
    category: "Eletrônicos",
    price: "R$ 249,90",
    oldPrice: "R$ 319,90",
    condition: "Novo",
    location: "São Paulo, SP",
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=85",
    badge: "Oferta",
  },
  {
    name: "Câmera instantânea",
    category: "Fotografia",
    price: "R$ 389,00",
    oldPrice: "",
    condition: "Usado — ótimo estado",
    location: "Curitiba, PR",
    image:
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=900&q=85",
    badge: "Popular",
  },
  {
    name: "Tênis urbano",
    category: "Moda",
    price: "R$ 199,90",
    oldPrice: "",
    condition: "Novo",
    location: "Rio de Janeiro, RJ",
    image:
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=85",
    badge: "",
  },
  {
    name: "Cadeira de escritório",
    category: "Casa e escritório",
    price: "R$ 450,00",
    oldPrice: "R$ 520,00",
    condition: "Usado — bom estado",
    location: "Belo Horizonte, MG",
    image:
      "https://images.unsplash.com/photo-1505797149-43b0069ec26b?auto=format&fit=crop&w=900&q=85",
    badge: "Oferta",
  },
  {
    name: "Relógio clássico",
    category: "Acessórios",
    price: "R$ 279,00",
    oldPrice: "",
    condition: "Novo",
    location: "Porto Alegre, RS",
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=85",
    badge: "",
  },
  {
    name: "Mochila para viagem",
    category: "Acessórios",
    price: "R$ 159,90",
    oldPrice: "",
    condition: "Novo",
    location: "Recife, PE",
    image:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=85",
    badge: "Popular",
  },
];

const categories = [
  "Todos",
  "Eletrônicos",
  "Moda",
  "Casa e escritório",
  "Acessórios",
  "Fotografia",
];

export default function MarketplaceScreen() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Todos");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        category === "Todos" || product.category === category;
      const matchesSearch =
        query.length === 0 ||
        product.name.toLowerCase().includes(query) ||
        product.category.toLowerCase().includes(query) ||
        product.location.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [search, category]);

  function showProduct(product: Product) {
    Alert.alert(
      product.name,
      "Anúncio de demonstração — a compra ainda não está disponível no app.",
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backButtonText}>← Voltar</Text>
      </Pressable>

      <Text style={styles.kicker}>Compre e venda com a comunidade</Text>
      <Text style={styles.title}>Marketplace</Text>

      <TextInput
        style={styles.search}
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar produtos..."
        placeholderTextColor="#71717A"
        accessibilityLabel="Buscar produtos"
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categories}
        contentContainerStyle={styles.categoriesContent}
      >
        {categories.map((item) => (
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

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Nenhum produto encontrado</Text>
          <Text style={styles.emptyText}>
            Tente outra busca ou outra categoria.
          </Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.name}
          scrollEnabled={false}
          contentContainerStyle={styles.productsList}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Image
                source={{ uri: item.image }}
                style={styles.productImage}
                contentFit="cover"
                transition={200}
              />
              {item.badge ? (
                <Text style={styles.badge}>{item.badge}</Text>
              ) : null}
              <View style={styles.cardBody}>
                <Text style={styles.cardCategory}>{item.category}</Text>
                <Text style={styles.cardName}>{item.name}</Text>
                <View style={styles.priceRow}>
                  <Text style={styles.price}>{item.price}</Text>
                  {item.oldPrice ? (
                    <Text style={styles.oldPrice}>{item.oldPrice}</Text>
                  ) : null}
                </View>
                <Text style={styles.meta}>
                  {item.condition} · {item.location}
                </Text>
                <Pressable
                  style={styles.viewButton}
                  onPress={() => showProduct(item)}
                >
                  <Text style={styles.viewButtonText}>Ver produto</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      <Text style={styles.demoNote}>
        Os anúncios desta tela são conteúdo de demonstração, iguais aos da
        web. Ainda não há compra, venda ou anúncio de verdade.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0b0d12",
  },
  content: {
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
  kicker: {
    color: "#C4B5FD",
    fontSize: 14,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    marginTop: 4,
  },
  search: {
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    color: "#FFFFFF",
    fontSize: 15,
    marginTop: 20,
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
    borderColor: "rgba(255, 255, 255, 0.1)",
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  categoryChipActive: {
    backgroundColor: "#FFFFFF",
    borderColor: "#FFFFFF",
  },
  categoryChipText: {
    color: "#D4D4D8",
    fontSize: 14,
  },
  categoryChipTextActive: {
    color: "#111827",
    fontWeight: "700",
  },
  productsList: {
    gap: 16,
    marginTop: 20,
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.035)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    overflow: "hidden",
  },
  productImage: {
    width: "100%",
    aspectRatio: 16 / 10,
    backgroundColor: "#1F2937",
  },
  badge: {
    position: "absolute",
    top: 12,
    left: 12,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 999,
    color: "#FFFFFF",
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
    color: "#C4B5FD",
    fontSize: 12,
    fontWeight: "700",
  },
  cardName: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    marginTop: 4,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    marginTop: 8,
  },
  price: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  oldPrice: {
    color: "#71717A",
    fontSize: 13,
    textDecorationLine: "line-through",
  },
  meta: {
    color: "#A1A1AA",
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
    color: "#DDD6FE",
    fontSize: 14,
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
    marginTop: 8,
    textAlign: "center",
  },
  demoNote: {
    color: "#71717A",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 20,
  },
});
