import { useMemo, useState } from "react";
import {
  FlatList,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";

type AiTool = {
  name: string;
  category: string;
  description: string;
  url: string;
  image: string;
  label: string;
};

const aiTools: AiTool[] = [
  {
    name: "ChatGPT",
    category: "Assistentes",
    description: "Converse, escreva, aprenda e crie com o assistente da OpenAI.",
    url: "https://chatgpt.com",
    image:
      "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=900&q=85",
    label: "Popular",
  },
  {
    name: "Google Gemini",
    category: "Assistentes",
    description: "Assistente do Google para ideias, pesquisas e tarefas do dia a dia.",
    url: "https://gemini.google.com",
    image:
      "https://images.unsplash.com/photo-1676299081847-824916de030a?auto=format&fit=crop&w=900&q=85",
    label: "Destaque",
  },
  {
    name: "Claude",
    category: "Assistentes",
    description: "IA da Anthropic para escrita, análise e conversas complexas.",
    url: "https://claude.ai",
    image:
      "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=900&q=85",
    label: "Para escrever",
  },
  {
    name: "Microsoft Copilot",
    category: "Assistentes",
    description: "Assistente de IA da Microsoft para responder e ajudar em tarefas.",
    url: "https://copilot.microsoft.com",
    image:
      "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=85",
    label: "Destaque",
  },
  {
    name: "Perplexity",
    category: "Pesquisa",
    description: "Pesquise na internet com respostas acompanhadas de fontes.",
    url: "https://www.perplexity.ai",
    image:
      "https://images.unsplash.com/photo-1456324504439-367cee3b3c32?auto=format&fit=crop&w=900&q=85",
    label: "Pesquisa",
  },
  {
    name: "Midjourney",
    category: "Imagens",
    description: "Crie imagens a partir de descrições em texto.",
    url: "https://www.midjourney.com",
    image:
      "https://images.unsplash.com/photo-1547891654-e66ed7ebb968?auto=format&fit=crop&w=900&q=85",
    label: "Criatividade",
  },
  {
    name: "Canva Magic Studio",
    category: "Design",
    description: "Crie designs e use ferramentas de IA dentro do Canva.",
    url: "https://www.canva.com/magic/",
    image:
      "https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=900&q=85",
    label: "Design",
  },
  {
    name: "GitHub Copilot",
    category: "Programação",
    description: "Assistente de programação integrado ao seu fluxo de trabalho.",
    url: "https://github.com/features/copilot",
    image:
      "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=900&q=85",
    label: "Programação",
  },
];

const categories = [
  "Todas",
  "Assistentes",
  "Pesquisa",
  "Imagens",
  "Design",
  "Programação",
];

export default function GrupoIaScreen() {
  const [category, setCategory] = useState("Todas");

  const filteredTools = useMemo(
    () =>
      category === "Todas"
        ? aiTools
        : aiTools.filter((tool) => tool.category === category),
    [category],
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()} style={styles.backButton}>
        <Text style={styles.backButtonText}>← Voltar</Text>
      </Pressable>

      <Text style={styles.eyebrow}>Central de ferramentas</Text>
      <Text style={styles.title}>Descubra ferramentas de IA</Text>
      <Text style={styles.subtitle}>
        Uma seleção para explorar assistentes e ferramentas de inteligência
        artificial.
      </Text>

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

      <Text style={styles.sectionTitle}>Explore ferramentas</Text>
      <Text style={styles.sectionSubtitle}>
        Abra o site oficial para conhecer cada ferramenta.
      </Text>

      <FlatList
        data={filteredTools}
        keyExtractor={(item) => item.name}
        scrollEnabled={false}
        contentContainerStyle={styles.toolsList}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Image
              source={{ uri: item.image }}
              style={styles.toolImage}
              contentFit="cover"
              transition={200}
            />
            <View style={styles.cardBody}>
              <View style={styles.cardTitleRow}>
                <Text style={styles.cardName}>{item.name}</Text>
                <Text style={styles.label}>{item.label}</Text>
              </View>
              <Text style={styles.cardCategory}>{item.category}</Text>
              <Text style={styles.cardDescription}>{item.description}</Text>
              <Pressable
                style={styles.openButton}
                onPress={() => void Linking.openURL(item.url)}
              >
                <Text style={styles.openButtonText}>Abrir site ↗</Text>
              </Pressable>
            </View>
          </View>
        )}
      />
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
    marginTop: 8,
  },
  subtitle: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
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
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
    marginTop: 24,
  },
  sectionSubtitle: {
    color: "#A1A1AA",
    fontSize: 13,
    marginTop: 4,
  },
  toolsList: {
    gap: 16,
    marginTop: 16,
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.035)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 16,
    overflow: "hidden",
  },
  toolImage: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: "#1F2937",
  },
  cardBody: {
    padding: 16,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cardName: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  label: {
    backgroundColor: "rgba(139, 92, 246, 0.15)",
    borderRadius: 999,
    color: "#DDD6FE",
    fontSize: 11,
    fontWeight: "700",
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  cardCategory: {
    color: "#C4B5FD",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4,
  },
  cardDescription: {
    color: "#A1A1AA",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
  },
  openButton: {
    alignItems: "center",
    backgroundColor: "#7C3AED",
    borderRadius: 10,
    marginTop: 14,
    paddingVertical: 10,
  },
  openButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
});
