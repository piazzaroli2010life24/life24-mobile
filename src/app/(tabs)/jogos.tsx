import { useMemo, useState } from "react";
import {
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
import { Life24Colors } from "@/constants/life24-theme";

type Game = {
  title: string;
  category: string;
  categoryKey: string;
  players: string;
  image: string;
};

const games: Game[] = [
  {
    title: "Stardew Valley",
    category: "Simulação · Relaxante",
    categoryKey: "Casual",
    players: "2,4 mil jogando",
    image:
      "https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Corrida Neon",
    category: "Corrida · Arcade",
    categoryKey: "Corrida",
    players: "1,8 mil jogando",
    image:
      "https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Aventura Pixel",
    category: "Aventura · Indie",
    categoryKey: "Aventura",
    players: "956 jogando",
    image:
      "https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Arena de Batalha",
    category: "Ação · Competitivo",
    categoryKey: "Ação",
    players: "3,1 mil jogando",
    image:
      "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Mundo Fantástico",
    category: "RPG · Fantasia",
    categoryKey: "RPG",
    players: "1,2 mil jogando",
    image:
      "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Futebol de Rua",
    category: "Esportes · Multiplayer",
    categoryKey: "Casual",
    players: "784 jogando",
    image:
      "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=900&q=85",
  },
];

const friends = [
  { name: "Marina Costa", status: "Jogando Corrida Neon", initials: "MC" },
  { name: "Lucas Alves", status: "Online agora", initials: "LA" },
  { name: "Rafa Lima", status: "Jogando Arena de Batalha", initials: "RL" },
];

const categories = ["Todos", "Aventura", "Ação", "Corrida", "RPG", "Casual"];

export default function JogosScreen() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Todos");
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const filteredGames = useMemo(() => {
    const query = search.trim().toLowerCase();
    return games.filter((game) => {
      const matchesCategory =
        category === "Todos" || game.categoryKey === category;
      const matchesSearch =
        query.length === 0 ||
        game.title.toLowerCase().includes(query) ||
        game.category.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [search, category]);

  function toggleSaved(title: string) {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(title)) {
        next.delete(title);
      } else {
        next.add(title);
      }
      return next;
    });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>Sua próxima partida começa aqui</Text>
      <Text style={styles.title}>Jogos</Text>

      <TextInput
        style={styles.search}
        value={search}
        onChangeText={setSearch}
        placeholder="Buscar jogos..."
        placeholderTextColor="#71717A"
        accessibilityLabel="Buscar jogos"
      />

      <View style={styles.hero}>
        <Text style={styles.heroBadge}>✨ DESTAQUE DA COMUNIDADE</Text>
        <Text style={styles.heroTitle}>Encontre seu próximo jogo favorito</Text>
        <Text style={styles.heroText}>
          Explore sugestões, veja o que seus amigos estão jogando e descubra
          novas aventuras.
        </Text>
      </View>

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

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Descubra jogos</Text>
        <Text style={styles.sectionCount}>{filteredGames.length} jogos</Text>
      </View>
      <Text style={styles.sectionSubtitle}>
        Uma seleção para explorar — conteúdo de demonstração.
      </Text>

      {filteredGames.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Nenhum jogo encontrado</Text>
          <Text style={styles.emptyText}>
            Tente outra busca ou outra categoria.
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredGames}
          keyExtractor={(item) => item.title}
          scrollEnabled={false}
          contentContainerStyle={styles.gamesList}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Image
                source={{ uri: item.image }}
                style={styles.gameImage}
                contentFit="cover"
                transition={200}
              />
              <View style={styles.cardBody}>
                <View style={styles.cardTop}>
                  <View style={styles.cardTitleWrap}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.cardCategory}>{item.category}</Text>
                  </View>
                  <Pressable
                    style={styles.saveButton}
                    onPress={() => toggleSaved(item.title)}
                    accessibilityRole="button"
                    accessibilityLabel={`Salvar ${item.title}`}
                  >
                    <Text style={styles.saveButtonText}>
                      {saved.has(item.title) ? "♥" : "♡"}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.cardBottom}>
                  <Text style={styles.players}>● {item.players}</Text>
                  <Pressable style={styles.viewButton}>
                    <Text style={styles.viewButtonText}>Ver jogo</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          )}
        />
      )}

      <View style={styles.friendsBox}>
        <Text style={styles.friendsTitle}>Amigos jogando</Text>
        <Text style={styles.friendsSubtitle}>Veja quem está online</Text>
        {friends.map((friend) => (
          <View key={friend.name} style={styles.friendRow}>
            <View style={styles.friendAvatar}>
              <Text style={styles.friendInitials}>{friend.initials}</Text>
              <View style={styles.onlineDot} />
            </View>
            <View style={styles.friendInfo}>
              <Text style={styles.friendName}>{friend.name}</Text>
              <Text style={styles.friendStatus}>{friend.status}</Text>
            </View>
          </View>
        ))}
        <Pressable
          style={styles.friendsButton}
          onPress={() => router.push("/(tabs)/comunidades")}
        >
          <Text style={styles.friendsButtonText}>Ver amigos e comunidades</Text>
        </Pressable>
        <Text style={styles.demoNote}>
          Os jogos e os amigos desta tela são conteúdo de demonstração, iguais
          aos da web. Os jogos jogáveis de verdade ainda não existem.
        </Text>
      </View>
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
    paddingBottom: 32,
  },
  kicker: {
    color: "#C4B5FD",
    fontSize: 14,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 32,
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
  hero: {
    backgroundColor: Life24Colors.violetHero,
    borderWidth: 1,
    borderColor: Life24Colors.violetHeroBorder,
    borderRadius: 24,
    marginTop: 20,
    padding: 24,
  },
  heroBadge: {
    color: "#DDD6FE",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
    marginTop: 16,
  },
  heroText: {
    color: "#D4D4D8",
    fontSize: 14,
    lineHeight: 22,
    marginTop: 10,
  },
  categories: {
    marginTop: 20,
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
  sectionHeader: {
    alignItems: "flex-end",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 28,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
  },
  sectionCount: {
    color: "#71717A",
    fontSize: 13,
  },
  sectionSubtitle: {
    color: "#A1A1AA",
    fontSize: 13,
    marginTop: 4,
  },
  gamesList: {
    gap: 16,
    marginTop: 16,
  },
  card: {
    backgroundColor: Life24Colors.surface,
    borderWidth: 1,
    borderColor: Life24Colors.border,
    borderRadius: 16,
    overflow: "hidden",
  },
  gameImage: {
    width: "100%",
    aspectRatio: 16 / 10,
    backgroundColor: Life24Colors.surfaceElevated,
  },
  cardBody: {
    padding: 16,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  cardTitleWrap: {
    flex: 1,
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  cardCategory: {
    color: "#A1A1AA",
    fontSize: 12,
    marginTop: 4,
  },
  saveButton: {
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  saveButtonText: {
    color: "#D4D4D8",
    fontSize: 16,
  },
  cardBottom: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16,
  },
  players: {
    color: "#A1A1AA",
    fontSize: 12,
  },
  viewButton: {
    backgroundColor: "rgba(139, 92, 246, 0.15)",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  viewButtonText: {
    color: "#DDD6FE",
    fontSize: 12,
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
  friendsBox: {
    backgroundColor: Life24Colors.surface,
    borderWidth: 1,
    borderColor: Life24Colors.border,
    borderRadius: 16,
    marginTop: 24,
    padding: 20,
  },
  friendsTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  friendsSubtitle: {
    color: "#A1A1AA",
    fontSize: 12,
    marginTop: 4,
  },
  friendRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    marginTop: 16,
  },
  friendAvatar: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#7C3AED",
    borderRadius: 20,
    height: 40,
    width: 40,
  },
  friendInitials: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800",
  },
  onlineDot: {
    position: "absolute",
    bottom: 0,
    right: 0,
    backgroundColor: "#34D399",
    borderWidth: 2,
    borderColor: Life24Colors.surface,
    borderRadius: 6,
    height: 12,
    width: 12,
  },
  friendInfo: {
    flex: 1,
  },
  friendName: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "600",
  },
  friendStatus: {
    color: "#A1A1AA",
    fontSize: 12,
    marginTop: 2,
  },
  friendsButton: {
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    marginTop: 20,
    paddingVertical: 10,
  },
  friendsButtonText: {
    color: "#E4E4E7",
    fontSize: 14,
  },
  demoNote: {
    color: "#71717A",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 16,
  },
});
