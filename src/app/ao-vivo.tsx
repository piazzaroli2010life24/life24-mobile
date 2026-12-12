import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Camera } from "expo-camera";
import {
  AudioSession,
  LiveKitRoom,
  VideoTrack,
  useRoomContext,
  useTracks,
} from "@livekit/react-native";
import {
  ConnectionState,
  RoomEvent,
  Track,
  type LocalVideoTrack,
} from "livekit-client";
import { useMetaGlasses } from "@/hooks/useMetaGlasses";
import { supabase } from "@/lib/supabase/client";
import {
  iniciarOculosAoVivo,
  pararOculosAoVivo,
  publishGlassesTrack,
  unpublishGlassesTrack,
} from "@/lib/glasses-live";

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
type Modo = "oculos" | "iphone";

function PreviaLocal({ espelhar }: { espelhar: boolean }) {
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
      mirror={espelhar}
    />
  );
}

/**
 * Publica o vídeo dos óculos assim que a sala conecta e limpa tudo ao sair.
 * O áudio é o microfone do iPhone (LiveKitRoom com audio ligado).
 */
function PublicadorOculos({
  trackId,
  onError,
}: {
  trackId: string;
  onError: (message: string) => void;
}) {
  const room = useRoomContext();

  useEffect(() => {
    let cancelled = false;
    let localTrack: LocalVideoTrack | null = null;

    const publish = async () => {
      try {
        const result = await publishGlassesTrack(room, trackId);
        if (cancelled) {
          await unpublishGlassesTrack(room, result.localTrack).catch(
            () => {},
          );
          return;
        }
        localTrack = result.localTrack;
      } catch (err) {
        console.error("Erro ao publicar o vídeo dos óculos:", err);
        if (!cancelled) {
          onError(
            err instanceof Error
              ? err.message
              : "Não foi possível iniciar o vídeo dos óculos.",
          );
        }
      }
    };

    if (room.state === ConnectionState.Connected) {
      void publish();
    } else {
      room.once(RoomEvent.Connected, () => {
        if (!cancelled) {
          void publish();
        }
      });
    }

    return () => {
      cancelled = true;
      if (localTrack) {
        void unpublishGlassesTrack(room, localTrack).catch(() => {});
      } else {
        // Mesmo sem track publicado, garante que a ponte nativa parou.
        void pararOculosAoVivo().catch(() => {});
      }
    };
  }, [room, trackId, onError]);

  return null;
}

export default function AoVivoScreen() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("parado");
  const [modo, setModo] = useState<Modo>("oculos");
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [glassesTrackId, setGlassesTrackId] = useState<string | null>(null);
  const identityRef = useRef(
    `iphone-${Date.now().toString(36)}${Math.floor(
      Math.random() * 1000000,
    ).toString(36)}`,
  );

  const {
    isConfigured,
    registrationState,
    permissionStatus,
    devices,
    sdkReady,
    configure,
    checkPermissionStatus,
    requestPermission,
    refreshDevices,
  } = useMetaGlasses({
    // Mesmo padrão da tela de óculos: o SDK já é configurado na abertura
    // do app; aqui só sincronizamos o estado do hook.
    autoConfig: false,
  });

  useEffect(() => {
    if (sdkReady && !isConfigured) {
      void configure().catch((err: unknown) => {
        console.error("Erro ao sincronizar o SDK dos óculos:", err);
      });
    }
  }, [sdkReady, isConfigured, configure]);

  useEffect(() => {
    if (isConfigured) {
      void checkPermissionStatus("camera").catch(() => {});
      void refreshDevices().catch(() => {});
    }
  }, [isConfigured, checkPermissionStatus, refreshDevices]);

  const connectedDevice = devices.find(
    (device) => device.linkState === "connected",
  );

  const sairDoAoVivo = useCallback(() => {
    setToken(null);
    setStatus("parado");
    void AudioSession.stopAudioSession().catch(() => {});
  }, []);

  const erroOculos = useCallback(
    (message: string) => {
      setError(message);
      sairDoAoVivo();
    },
    [sairDoAoVivo],
  );

  const entrarAoVivo = useCallback(
    async (modoEscolhido: Modo) => {
      setError(null);
      setStatus("conectando");
      setModo(modoEscolhido);

      if (modoEscolhido === "iphone") {
        const camera = await Camera.requestCameraPermissionsAsync();
        if (!camera.granted) {
          setError(
            "Permita o acesso à câmera para entrar ao vivo. Você pode liberar em Ajustes do iPhone > LIFE24h > Câmera.",
          );
          setStatus("parado");
          return;
        }
      } else {
        if (!connectedDevice) {
          setError(
            "Nenhum óculos conectado. Ligue os óculos, coloque no rosto e tente de novo.",
          );
          setStatus("parado");
          return;
        }
        if (registrationState !== "registered") {
          setError(
            "Os óculos ainda não estão registrados. Abra a tela dos óculos e toque em Registrar óculos.",
          );
          setStatus("parado");
          return;
        }
        if (permissionStatus !== "granted") {
          const result = await requestPermission("camera").catch(
            () => "denied" as const,
          );
          if (result !== "granted") {
            setError(
              "Permissão da câmera dos óculos negada. Libere no app Meta AI e tente de novo.",
            );
            setStatus("parado");
            return;
          }
        }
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
        // Liga os óculos antes de entrar na sala (ordem do teste de
        // frames, que funciona). Ligar já dentro da sala dava tela preta.
        if (modoEscolhido === "oculos" && connectedDevice) {
          const trackId = await iniciarOculosAoVivo(
            connectedDevice.identifier,
          );
          setGlassesTrackId(trackId);
        }
        // Identidade fixa por usuário: entrar de novo substitui a sessão
        // antiga na sala, em vez de deixar uma tela preta fantasma ao
        // lado da live. Sem sessão, mantém o nome aleatório.
        const { data: sessionData } = await supabase.auth.getSession();
        const userId = sessionData.session?.user?.id;
        if (userId) {
          identityRef.current = `iphone-${userId}`;
        }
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
        // Sessão de áudio ativa mantém o ao vivo transmitindo mesmo com o
        // app minimizado ou a tela bloqueada (modo de fundo "audio").
        await AudioSession.startAudioSession().catch(() => {});
        setToken(data.token);
        setStatus("ao-vivo");
      } catch (err) {
        void pararOculosAoVivo().catch(() => {});
        setGlassesTrackId(null);
        console.error("Erro ao entrar ao vivo:", err);
        setError(
          "Não foi possível entrar ao vivo. Confira se o site está rodando no PC (npm run dev) e se o endereço do servidor de token está certo no .env do app (EXPO_PUBLIC_LIVEKIT_TOKEN_URL).",
        );
        setStatus("parado");
      }
    },
    [connectedDevice, registrationState, permissionStatus, requestPermission],
  );

  if (token) {
    return (
      <View style={styles.container}>
        <LiveKitRoom
          serverUrl={LIVEKIT_URL}
          token={token}
          connect
          audio={modo === "iphone"}
          video={modo === "iphone"}
          onDisconnected={sairDoAoVivo}
          onError={(err) => {
            console.error("Erro na sala ao vivo:", err);
            setError("A conexão ao vivo caiu. Tente entrar novamente.");
            sairDoAoVivo();
          }}
        >
          {modo === "oculos" && glassesTrackId ? (
            <PublicadorOculos
              trackId={glassesTrackId}
              onError={erroOculos}
            />
          ) : null}
          <View style={styles.liveHeader}>
            <Text style={styles.liveBadge}>● AO VIVO</Text>
            <Text style={styles.liveTitle}>
              {modo === "oculos"
                ? "Você está ao vivo com os óculos"
                : "Você está ao vivo"}
            </Text>
            <Text style={styles.liveText}>
              Quem abrir a página Life24h na web vê este vídeo em tempo real.
            </Text>
          </View>
          <PreviaLocal espelhar={modo === "iphone"} />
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

  const conectando = status === "conectando";

  return (
    <View style={styles.container}>
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>‹ Voltar</Text>
      </Pressable>

      <View style={styles.hero}>
        <Text style={styles.heroBadge}>● AO VIVO</Text>
        <Text style={styles.heroTitle}>Entrar ao vivo</Text>
        <Text style={styles.heroText}>
          Transmita com os óculos Ray-Ban Meta ou com a câmera do iPhone para
          a sala Life24h. Quem abrir a página Life24h na web assiste em tempo
          real.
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
          (conectando || !connectedDevice) && styles.goLiveButtonDisabled,
        ]}
        onPress={() => void entrarAoVivo("oculos")}
        disabled={conectando || !connectedDevice}
        accessibilityRole="button"
        accessibilityLabel="Entrar ao vivo com os óculos"
      >
        {conectando && modo === "oculos" ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.goLiveButtonText}>
            Entrar ao vivo com os óculos
          </Text>
        )}
      </Pressable>
      <Text style={styles.hint}>
        {connectedDevice
          ? `Óculos conectado: ${connectedDevice.name || connectedDevice.identifier}. O áudio é o microfone do iPhone.`
          : "Óculos não encontrado. Ligue os óculos e coloque no rosto para o botão acender."}
      </Text>

      <Pressable
        style={[
          styles.secondaryButton,
          conectando && styles.goLiveButtonDisabled,
        ]}
        onPress={() => void entrarAoVivo("iphone")}
        disabled={conectando}
        accessibilityRole="button"
        accessibilityLabel="Entrar ao vivo com a câmera do iPhone"
      >
        {conectando && modo === "iphone" ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.secondaryButtonText}>
            Entrar ao vivo com a câmera do iPhone
          </Text>
        )}
      </Pressable>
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
  secondaryButton: {
    alignItems: "center",
    backgroundColor: "#27272A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 999,
    marginTop: 16,
    paddingVertical: 16,
  },
  secondaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  hint: {
    color: "#71717A",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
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
