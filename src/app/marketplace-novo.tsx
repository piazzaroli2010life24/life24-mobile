import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { Life24Colors, Life24Radii } from "@/constants/life24-theme";
import { supabase } from "@/lib/supabase/client";
import {
  CATEGORIAS,
  CONDICOES,
  formatarBRL,
  parsePrecoParaCents,
} from "@/lib/marketplace";

export default function MarketplaceNovoScreen() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [title, setTitle] = useState("");
  const [priceText, setPriceText] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIAS[0]);
  const [condition, setCondition] = useState<string>(CONDICOES[0]);
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [description, setDescription] = useState("");

  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function checkAuth() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUserId(user?.id ?? null);
      setUserEmail(user?.email ?? null);
      setCheckingAuth(false);
    }
    void checkAuth();
  }, []);

  async function escolherFoto() {
    setError(null);
    const { status } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      setError(
        "A permissão da galeria é necessária para escolher a foto. " +
          "Você também pode colar a URL de uma imagem abaixo.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.8,
    });
    if (result.canceled || result.assets.length === 0) return;
    setPhotoUri(result.assets[0].uri);
  }

  async function publicar() {
    setError(null);
    if (!userId) {
      setError("Entre na sua conta para anunciar.");
      return;
    }

    const titulo = title.trim();
    if (titulo.length < 3) {
      setError("Escreva um título com pelo menos 3 letras.");
      return;
    }
    const priceCents = parsePrecoParaCents(priceText);
    if (priceCents === null) {
      setError('Preço inválido. Exemplos: 249,90 · 1.299,90 · 250');
      return;
    }
    const cidade = city.trim();
    if (!cidade) {
      setError("Informe a cidade onde o produto está.");
      return;
    }
    const uf = state.trim().toUpperCase();
    if (uf && !/^[A-Z]{2}$/.test(uf)) {
      setError("A UF deve ter 2 letras (ex.: MG).");
      return;
    }
    const urlColada = imageUrl.trim();
    if (urlColada && !/^https?:\/\//i.test(urlColada)) {
      setError("A URL da imagem deve começar com http:// ou https://");
      return;
    }
    if (!photoUri && !urlColada) {
      setError("Escolha uma foto do produto ou cole a URL de uma imagem.");
      return;
    }

    setPublishing(true);
    try {
      // Foto: upload para o bucket 'marketplace' em <uid>/<ts>.jpg
      // (mesmo padrão de fetch+blob do postar.tsx). Se o upload falhar
      // e houver URL colada, usa a URL.
      let finalImageUrl = urlColada;
      if (photoUri) {
        try {
          const response = await fetch(photoUri);
          const blob = await response.blob();
          const filePath = `${userId}/${Date.now()}.jpg`;
          const { error: uploadError } = await supabase.storage
            .from("marketplace")
            .upload(filePath, blob, { contentType: "image/jpeg" });
          if (uploadError) throw uploadError;
          const { data: publicUrlData } = supabase.storage
            .from("marketplace")
            .getPublicUrl(filePath);
          finalImageUrl = publicUrlData.publicUrl;
        } catch (uploadErr) {
          if (!urlColada) {
            const mensagem =
              uploadErr instanceof Error ? uploadErr.message : "erro no envio";
            setError(
              `Não foi possível enviar a foto: ${mensagem}. ` +
                "Tente de novo ou cole a URL de uma imagem.",
            );
            return;
          }
        }
      }

      // Nome do vendedor: perfil, senão prefixo do e-mail.
      let sellerName = "Vendedor LIFE24h";
      const { data: profile } = await supabase
        .from("profiles")
        .select("username, full_name")
        .eq("id", userId)
        .maybeSingle();
      const nomePerfil =
        (profile?.full_name as string | null)?.trim() ||
        (profile?.username as string | null)?.trim();
      if (nomePerfil) {
        sellerName = nomePerfil;
      } else if (userEmail) {
        sellerName = userEmail.split("@")[0] || sellerName;
      }

      const { data: inserted, error: insertError } = await supabase
        .from("marketplace_listings")
        .insert({
          seller_id: userId,
          seller_name: sellerName,
          title: titulo,
          description: description.trim(),
          price_cents: priceCents,
          category,
          condition,
          city: cidade,
          state: uf,
          image_urls: finalImageUrl ? [finalImageUrl] : [],
          status: "ativo",
          is_demo: false,
        })
        .select("id")
        .single();

      if (insertError || !inserted) {
        setError(
          `Não foi possível publicar o anúncio: ${
            insertError?.message ?? "erro desconhecido"
          }`,
        );
        return;
      }

      router.replace(`/marketplace-detalhe?id=${inserted.id}` as never);
    } catch {
      setError("Não foi possível publicar o anúncio. Tente novamente.");
    } finally {
      setPublishing(false);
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
          Você precisa estar logado para criar um anúncio no marketplace.
        </Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryButtonText}>Ir para o login</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
          <Text style={styles.secondaryButtonText}>Voltar</Text>
        </Pressable>
      </View>
    );
  }

  const previewUri = photoUri ?? (imageUrl.trim() || null);
  const pricePreview = parsePrecoParaCents(priceText);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Voltar</Text>
        </Pressable>

        <Text style={styles.title}>Criar anúncio</Text>
        <Text style={styles.subtitle}>
          Simples e rápido: foto, título e preço. Taxa de só 5% no Pix e 9%
          no cartão, cobrada apenas quando vender.
        </Text>

        {previewUri ? (
          <Image
            source={{ uri: previewUri }}
            style={styles.preview}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.preview, styles.noPhoto]}>
            <Text style={styles.noPhotoText}>Foto do produto</Text>
          </View>
        )}

        <Pressable style={styles.primaryButton} onPress={() => void escolherFoto()}>
          <Text style={styles.primaryButtonText}>
            {photoUri ? "Escolher outra foto" : "Escolher foto da galeria"}
          </Text>
        </Pressable>

        <Text style={styles.label}>Ou cole a URL de uma imagem</Text>
        <TextInput
          style={styles.input}
          value={imageUrl}
          onChangeText={setImageUrl}
          placeholder="https://..."
          placeholderTextColor={Life24Colors.textDim}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />

        <Text style={styles.label}>Título</Text>
        <TextInput
          style={styles.input}
          value={title}
          onChangeText={setTitle}
          placeholder="Ex.: Fone sem fio Pulse, lacrado"
          placeholderTextColor={Life24Colors.textDim}
          maxLength={120}
        />

        <Text style={styles.label}>Preço (R$)</Text>
        <TextInput
          style={styles.input}
          value={priceText}
          onChangeText={setPriceText}
          placeholder="Ex.: 249,90"
          placeholderTextColor={Life24Colors.textDim}
          keyboardType="decimal-pad"
        />
        {pricePreview !== null ? (
          <Text style={styles.hint}>{formatarBRL(pricePreview)}</Text>
        ) : null}

        <Text style={styles.label}>Categoria</Text>
        <View style={styles.chipsWrap}>
          {CATEGORIAS.map((item) => (
            <Pressable
              key={item}
              style={[
                styles.chip,
                category === item ? styles.chipActive : null,
              ]}
              onPress={() => setCategory(item)}
            >
              <Text
                style={[
                  styles.chipText,
                  category === item ? styles.chipTextActive : null,
                ]}
              >
                {item}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Condição</Text>
        <View style={styles.chipsWrap}>
          {CONDICOES.map((item) => (
            <Pressable
              key={item}
              style={[
                styles.chip,
                condition === item ? styles.chipActive : null,
              ]}
              onPress={() => setCondition(item)}
            >
              <Text
                style={[
                  styles.chipText,
                  condition === item ? styles.chipTextActive : null,
                ]}
              >
                {item}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.row}>
          <View style={styles.cityField}>
            <Text style={styles.label}>Cidade</Text>
            <TextInput
              style={styles.input}
              value={city}
              onChangeText={setCity}
              placeholder="Ex.: Itajubá"
              placeholderTextColor={Life24Colors.textDim}
            />
          </View>
          <View style={styles.ufField}>
            <Text style={styles.label}>UF</Text>
            <TextInput
              style={styles.input}
              value={state}
              onChangeText={(texto) => setState(texto.toUpperCase())}
              placeholder="MG"
              placeholderTextColor={Life24Colors.textDim}
              autoCapitalize="characters"
              maxLength={2}
            />
          </View>
        </View>

        <Text style={styles.label}>Descrição curta (opcional)</Text>
        <TextInput
          style={[styles.input, styles.descriptionInput]}
          value={description}
          onChangeText={setDescription}
          placeholder="Conte o essencial: estado, o que acompanha, entrega..."
          placeholderTextColor={Life24Colors.textDim}
          multiline
          maxLength={500}
        />

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <Pressable
          style={[styles.publishButton, publishing && styles.buttonDisabled]}
          onPress={() => void publicar()}
          disabled={publishing}
        >
          {publishing ? (
            <ActivityIndicator color={Life24Colors.text} />
          ) : (
            <Text style={styles.publishButtonText}>Publicar anúncio</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Life24Colors.background,
  },
  content: {
    paddingHorizontal: 20,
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
    fontSize: 26,
    fontWeight: "800",
  },
  subtitle: {
    color: Life24Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 20,
  },
  preview: {
    width: "100%",
    aspectRatio: 16 / 10,
    borderRadius: Life24Radii.lg,
    backgroundColor: Life24Colors.surfaceElevated,
    marginBottom: 12,
  },
  noPhoto: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Life24Colors.borderStrong,
    backgroundColor: Life24Colors.surface,
  },
  noPhotoText: {
    color: Life24Colors.textDim,
    fontSize: 15,
  },
  label: {
    color: Life24Colors.textBody,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 16,
    marginBottom: 8,
  },
  input: {
    backgroundColor: Life24Colors.inputBackground,
    borderWidth: 1,
    borderColor: Life24Colors.border,
    borderRadius: Life24Radii.md,
    color: Life24Colors.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  descriptionInput: {
    minHeight: 80,
    textAlignVertical: "top",
  },
  hint: {
    color: Life24Colors.success,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 6,
  },
  chipsWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: Life24Colors.borderStrong,
    borderRadius: Life24Radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: Life24Colors.violet,
    borderColor: Life24Colors.violet,
  },
  chipText: {
    color: Life24Colors.textBody,
    fontSize: 14,
  },
  chipTextActive: {
    color: Life24Colors.text,
    fontWeight: "700",
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  cityField: {
    flex: 1,
  },
  ufField: {
    width: 84,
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
  publishButton: {
    backgroundColor: Life24Colors.violet,
    borderRadius: Life24Radii.md,
    alignItems: "center",
    paddingVertical: 16,
    marginTop: 24,
  },
  publishButtonText: {
    color: Life24Colors.text,
    fontSize: 17,
    fontWeight: "800",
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
  errorText: {
    color: Life24Colors.dangerSoft,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 16,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
});
