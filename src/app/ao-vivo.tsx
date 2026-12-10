import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Camera } from "expo-camera";
import { LiveKitRoom, VideoTrack, useTracks } from "@livekit/react-native";
import { Track } from "livekit-client";

// URL do servidor LiveKit (projeto "life24h" no LiveKit Cloud).
// A chave secreta NÃO vai para o app: o token é gerado pelo site.
const LIVEKIT_URL =
  process.env.EXPO_PUBLIC_LIVEKIT_URL ??
  "wss://life24h-wycufkh1.livekit.cloud";
// Endereço da rota de token do site. No iPhone físico, "localhost" não
// funciona: aponte para o endereço do PC na rede local, por exemplo
// http://192.168.0.3:3000/api/livekit/token (variável no .env do app).
const TOKEN_URL =
  process.env.EXPO_PUBLIC_LIVEKIT_TOKEN_URL ??
  "http://localhost:3000/api/livekit/token";
const ROOM_NAME = "life24h";

type Status = "parado" | "conectando" | "ao-vivo";

function PreviaLocal() {
  const tracks = useTracks([Track.Source.Camera]);
  const trackRef = tracks.find((track) => track.participant.isLocal);

  if (!trackRef) {
    return (
      <View style={styles.previewLoading}>
        <ActivityIndicator size="large" color="#A78BFA" />
        <Text style={styles.previewLoadingText}>Ligando a câmera...</Text>
      </View>
    );
  }

  return (
    <VideoTrack
      trackRef={trackRef}
      style={styles.preview}
      objectFit="cover"
      mirror
    />
  );
}

export default function AoVivoScreen() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("parado");
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const identityRef = useRef(
    `iphone-${Date.now().toString(36)}${Math.floor(
      Math.random() * 1000000,
    ).toString(36)}`,
  );

  const entrarAoVivo = useCallback(async () => {
    setError(null);
    setStatus("conectando");

    const camera = await Camera.requestCameraPermissionsAsync();
    if (!camera.granted) {
      setError(
        "Permita o acesso à câmera para entrar ao vivo. Você pode liberar em Ajustes do iPhone > LIFE24h > Câmera.",
      );
      setStatus("parado");
      return;
    }

    const microfone = await Camera.requestMicrophonePermissionsAsync();
    if (!microfone.granted) {
      setError(
        "Permita o acesso ao microfone para entrar ao vivo. Você pode liberar em Ajustes do iPhone > LIFE24h > Microfone.",
      );
      setStatus("parado");
      return;
    }

    try {
      const response = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room: ROOM_NAME,
          identity: identityRef.current,
          role: "publisher",
        }),
      });
      if (!response.ok) {
        throw new Error(`token ${response.status}`);
      }
      const data = (await response.json()) as { token?: string };
      if (!data.token) {
        throw new Error("resposta sem token");
      }
      setToken(data.token);
      setStatus("ao-vivo");
    } catch (err) {
      console.error("Erro ao entrar ao vivo:", err);
      setError(
        "Não foi possível entrar ao vivo. Confira se o site está rodando no PC (npm run dev) e se o endereço do servidor de token está certo no .env do app (EXPO_PUBLIC_LIVEKIT_TOKEN_URL).",
      );
      setStatus("parado");
    }
  }, []);

  const sairDoAoVivo = useCallback(() => {
    setToken(null);
    setStatus("parado");
  }, []);

  if (token) {
    return (
      <View style={styles.container}>
        <LiveKitRoom
          serverUrl={LIVEKIT_URL}
          token={token}
          connect
          audio
          video
          onDisconnected={sairDoAoVivo}
          onError={(err) => {
            console.error("Erro na sala ao vivo:", err);
            setError("A conexão ao vivo caiu. Tente entrar novamente.");
            setToken(null);
            setStatus("parado");
          }}
        >
          <View style={styles.liveHeader}>
            <Text style={styles.liveBadge}>● AO VIVO</Text>
            <Text style={styles.liveTitle}>Você está ao vivo</Text>
            <Text style={styles.liveText}>
              Quem abrir a página Life24h na web vê este vídeo em tempo real.
            </Text>
          </View>
          <PreviaLocal />
          <Pressable
            style={styles.leaveButton}
            onPress={sairDoAoVivo}
            accessibilityRole="button"
            accessibilityLabel="Sair do ao vivo"
          >
            <Text style={styles.leaveButtonText}>Sair do ao vivo</Text>
          </Pressable>
        </LiveKitRoom>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>‹ Voltar</Text>
      </Pressable>

      <View style={styles.hero}>
        <Text style={styles.heroBadge}>● AO VIVO</Text>
        <Text style={styles.heroTitle}>Entrar ao vivo</Text>
        <Text style={styles.heroText}>
          Transmita com a câmera do iPhone para a sala Life24h. Quem abrir a
          página Life24h na web assiste em tempo real.
        </Text>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Pressable
        style={[
          styles.goLiveButton,
          status === "conectando" && styles.goLiveButtonDisabled,
        ]}
        onPress={() => void entrarAoVivo()}
        disabled={status === "conectando"}
        accessibilityRole="button"
        accessibilityLabel="Entrar ao vivo"
      >
        {status === "conectando" ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.goLiveButtonText}>Entrar ao vivo</Text>
        )}
      </Pressable>

      <Text style={styles.hint}>
        O ao vivo com os óculos Ray-Ban Meta vem depois — primeiro a câmera
        do iPhone.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090f",
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 32,
  },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  backButtonText: {
    color: "#C4B5FD",
    fontSize: 15,
    fontWeight: "700",
  },
  hero: {
    backgroundColor: "#241348",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "rgba(196, 181, 253, 0.2)",
    padding: 24,
    marginTop: 16,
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
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    marginTop: 16,
  },
  heroText: {
    color: "#D4D4D8",
    fontSize: 14,
    lineHeight: 22,
    marginTop: 10,
  },
  errorBox: {
    backgroundColor: "#450A0A",
    borderRadius: 12,
    marginTop: 16,
    padding: 12,
  },
  errorText: {
    color: "#FECACA",
    fontSize: 14,
    lineHeight: 20,
  },
  goLiveButton: {
    alignItems: "center",
    backgroundColor: "#DC2626",
    borderRadius: 999,
    marginTop: 24,
    paddingVertical: 16,
  },
  goLiveButtonDisabled: {
    opacity: 0.6,
  },
  goLiveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  hint: {
    color: "#71717A",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 16,
    textAlign: "center",
  },
  liveHeader: {
    alignItems: "center",
    paddingVertical: 8,
  },
  liveBadge: {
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
  liveTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
    marginTop: 12,
  },
  liveText: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    textAlign: "center",
  },
  preview: {
    flex: 1,
    backgroundColor: "#1F1F28",
    borderRadius: 16,
    marginTop: 16,
    overflow: "hidden",
  },
  previewLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "#1F1F28",
    borderRadius: 16,
    marginTop: 16,
  },
  previewLoadingText: {
    color: "#A1A1AA",
    fontSize: 14,
  },
  leaveButton: {
    alignItems: "center",
    backgroundColor: "#DC2626",
    borderRadius: 999,
    marginTop: 16,
    paddingVertical: 16,
  },
  leaveButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
});
