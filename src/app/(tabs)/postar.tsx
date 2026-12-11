import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import { router } from "expo-router";
import { Life24Colors } from "@/constants/life24-theme";
import { supabase } from "@/lib/supabase/client";

export default function PostarScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [userId, setUserId] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [takingPhoto, setTakingPhoto] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  useEffect(() => {
    async function checkAuth() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUserId(user?.id ?? null);
      setCheckingAuth(false);
    }
    void checkAuth();
  }, []);

  async function takePhoto() {
    setError(null);
    try {
      const photo = await cameraRef.current?.takePictureAsync({
        quality: 0.8,
      });
      if (photo?.uri) {
        setPhotoUri(photo.uri);
        setTakingPhoto(false);
      }
    } catch {
      setError("Não foi possível tirar a foto. Tente novamente.");
    }
  }

  async function publish() {
    setError(null);
    setSuccess(false);

    if (!userId) {
      setError("Entre na sua conta para publicar.");
      return;
    }
    if (!photoUri) {
      setError("Tire uma foto primeiro.");
      return;
    }

    setUploading(true);
    try {
      const response = await fetch(photoUri);
      const blob = await response.blob();
      const filePath = `posts/${userId}-${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("posts")
        .upload(filePath, blob, { contentType: "image/jpeg" });

      if (uploadError) {
        setError(`Não foi possível enviar a foto: ${uploadError.message}`);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("posts")
        .getPublicUrl(filePath);

      const { error: insertError } = await supabase.from("posts").insert({
        user_id: userId,
        content: caption.trim() || null,
        image_url: publicUrlData.publicUrl,
      });

      if (insertError) {
        setError(`Não foi possível publicar: ${insertError.message}`);
        return;
      }

      setPhotoUri(null);
      setCaption("");
      setSuccess(true);
    } catch {
      setError("Não foi possível publicar. Tente novamente.");
    } finally {
      setUploading(false);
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
        <Text style={styles.title}>Entre na sua conta</Text>
        <Text style={styles.centerText}>
          Você precisa estar logado para postar uma foto.
        </Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.replace("/login")}
        >
          <Text style={styles.primaryButtonText}>Ir para o login</Text>
        </Pressable>
      </View>
    );
  }

  if (takingPhoto) {
    return (
      <View style={styles.cameraContainer}>
        <CameraView ref={cameraRef} style={styles.camera} facing="back" />
        <View style={styles.cameraButtons}>
          <Pressable
            style={styles.secondaryButton}
            onPress={() => setTakingPhoto(false)}
          >
            <Text style={styles.secondaryButtonText}>Cancelar</Text>
          </Pressable>
          <Pressable style={styles.captureButton} onPress={() => void takePhoto()}>
            <Text style={styles.captureButtonText}>Tirar foto</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Postar foto</Text>
      <Text style={styles.subtitle}>
        Tire uma foto com a câmera e publique no feed.
      </Text>

      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          style={styles.preview}
          contentFit="cover"
        />
      ) : (
        <View style={styles.noPhoto}>
          <Text style={styles.noPhotoText}>Nenhuma foto ainda</Text>
        </View>
      )}

      <Pressable
        style={styles.primaryButton}
        onPress={async () => {
          if (!permission?.granted) {
            const result = await requestPermission();
            if (!result.granted) {
              setError("A permissão da câmera é necessária para tirar a foto.");
              return;
            }
          }
          setError(null);
          setTakingPhoto(true);
        }}
      >
        <Text style={styles.primaryButtonText}>
          {photoUri ? "Tirar outra foto" : "Abrir câmera"}
        </Text>
      </Pressable>

      <TextInput
        style={styles.captionInput}
        placeholder="Escreva uma legenda (opcional)"
        placeholderTextColor={Life24Colors.textDim}
        value={caption}
        onChangeText={setCaption}
        multiline
      />

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {success ? (
        <Text style={styles.successText}>
          Foto publicada! Veja no feed.
        </Text>
      ) : null}

      <Pressable
        style={[styles.publishButton, uploading && styles.buttonDisabled]}
        onPress={() => void publish()}
        disabled={uploading}
      >
        {uploading ? (
          <ActivityIndicator color={Life24Colors.text} />
        ) : (
          <Text style={styles.publishButtonText}>Publicar no feed</Text>
        )}
      </Pressable>

      {success ? (
        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push("/(tabs)")}
        >
          <Text style={styles.secondaryButtonText}>Ver no feed</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: Life24Colors.background,
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 32,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: Life24Colors.background,
    paddingHorizontal: 24,
  },
  centerText: {
    color: Life24Colors.textSecondary,
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
  },
  title: {
    color: Life24Colors.text,
    fontSize: 24,
    fontWeight: "800",
  },
  subtitle: {
    color: Life24Colors.textSecondary,
    fontSize: 15,
    marginTop: 4,
    marginBottom: 20,
  },
  preview: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: 16,
    backgroundColor: Life24Colors.surfaceElevated,
    marginBottom: 16,
  },
  noPhoto: {
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: 16,
    backgroundColor: Life24Colors.surface,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: Life24Colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  noPhotoText: {
    color: Life24Colors.textDim,
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: Life24Colors.violet,
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 14,
    marginBottom: 12,
  },
  primaryButtonText: {
    color: Life24Colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  publishButton: {
    backgroundColor: Life24Colors.violet,
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 14,
    marginTop: 4,
  },
  publishButtonText: {
    color: Life24Colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  secondaryButton: {
    borderColor: Life24Colors.borderStrong,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 12,
    marginTop: 12,
  },
  secondaryButtonText: {
    color: Life24Colors.textBody,
    fontSize: 15,
    fontWeight: "700",
  },
  captionInput: {
    backgroundColor: Life24Colors.inputBackground,
    borderColor: Life24Colors.border,
    borderWidth: 1,
    borderRadius: 12,
    color: Life24Colors.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 80,
    textAlignVertical: "top",
    marginBottom: 12,
  },
  errorText: {
    color: Life24Colors.dangerSoft,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  successText: {
    color: Life24Colors.success,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },
  camera: {
    flex: 1,
  },
  cameraButtons: {
    flexDirection: "row",
    gap: 12,
    padding: 20,
    paddingBottom: 40,
    backgroundColor: "#000000",
  },
  captureButton: {
    flex: 1,
    backgroundColor: Life24Colors.violet,
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 14,
  },
  captureButtonText: {
    color: Life24Colors.text,
    fontSize: 16,
    fontWeight: "700",
  },
});
