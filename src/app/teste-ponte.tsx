import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { LocalVideoTrack, Room } from "livekit-client";
import { probeGlassesFrames } from "expo-glasses-livekit";
import { useMetaGlasses } from "@/hooks/useMetaGlasses";
import { publishTestTrack, unpublishTestTrack } from "@/lib/test-track";

// Mesmos endereços do ao-vivo: o token vem do site, o vídeo vai para a
// sala "life24h" e aparece em http://localhost:3000/life24h.
const LIVEKIT_URL =
  process.env.EXPO_PUBLIC_LIVEKIT_URL ??
  "wss://life24h-wycufkh1.livekit.cloud";
const TOKEN_URL =
  process.env.EXPO_PUBLIC_LIVEKIT_TOKEN_URL ??
  "http://localhost:3000/api/livekit/token";
const ROOM_NAME = "life24h";

export default function TestePonteScreen() {
  const router = useRouter();
  const {
    devices,
    streamState,
    isConfigured,
    registrationState,
    sdkReady,
    configure,
    refreshDevices,
  } = useMetaGlasses({
    autoConfig: false,
  });
  const connectedDevice = devices.find(
    (device) => device.linkState === "connected",
  );

  const [probeBusy, setProbeBusy] = useState(false);
  const [probeResult, setProbeResult] = useState<string | null>(null);
  const [testBusy, setTestBusy] = useState(false);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const roomRef = useRef<Room | null>(null);
  const localTrackRef = useRef<LocalVideoTrack | null>(null);
  const identityRef = useRef(
    `teste-ponte-${Date.now().toString(36)}${Math.floor(
      Math.random() * 1000000,
    ).toString(36)}`,
  );

  // Sincroniza o estado do hook com o SDK já configurado na abertura
  // do app (mesmo padrão da tela dos óculos). Sem isto, o hook desta
  // tela nunca fica "configurado" e refreshDevices() lança
  // "SDK not configured", deixando a lista de óculos vazia.
  useEffect(() => {
    if (sdkReady && !isConfigured) {
      void configure().catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "Erro ao sincronizar o SDK dos óculos.",
        );
      });
    }
  }, [sdkReady, isConfigured, configure]);

  const atualizarDispositivos = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshDevices();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível atualizar a lista de óculos.",
      );
    } finally {
      setRefreshing(false);
    }
  }, [refreshDevices]);

  // Atualiza a lista de óculos quando o hook fica pronto.
  useEffect(() => {
    if (isConfigured) {
      void atualizarDispositivos();
    }
  }, [isConfigured, atualizarDispositivos]);

  // Para o teste ao sair da tela, se ainda estiver rodando.
  useEffect(() => {
    return () => {
      const room = roomRef.current;
      const track = localTrackRef.current;
      roomRef.current = null;
      localTrackRef.current = null;
      void (async () => {
        if (room && track) {
          await unpublishTestTrack(room, track).catch(() => {});
        }
        await room?.disconnect().catch(() => {});
      })();
    };
  }, []);

  const rodarSpikeA = useCallback(async () => {
    if (!connectedDevice) {
      setError(
        "Nenhum óculos conectado. Abra a tela dos óculos e confira o pareamento.",
      );
      return;
    }
    setError(null);
    setProbeResult(null);
    setProbeBusy(true);
    try {
      const result = await probeGlassesFrames(connectedDevice.identifier);
      setProbeResult(
        `frames: ${result.frames}\n` +
          `tamanho: ${result.width}x${result.height}\n` +
          `formato de pixel: ${result.pixelFormat || "(nenhum frame)"}`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha na prova de frames.",
      );
    } finally {
      setProbeBusy(false);
    }
  }, [connectedDevice]);

  const rodarSpikeB = useCallback(async () => {
    setError(null);
    setTestStatus(null);
    setTestBusy(true);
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

      const room = new Room();
      await room.connect(LIVEKIT_URL, data.token);
      roomRef.current = room;

      const { trackId, localTrack } = await publishTestTrack(room);
      localTrackRef.current = localTrack;
      setTestStatus(
        `Publicando track de teste (${trackId}). Abra http://localhost:3000/life24h no PC: deve aparecer um vídeo de cor sólida mudando de cor a cada segundo.`,
      );
    } catch (err) {
      console.error("Erro no Spike B:", err);
      setError(err instanceof Error ? err.message : "Falha no teste de vídeo.");
      await roomRef.current?.disconnect().catch(() => {});
      roomRef.current = null;
    } finally {
      setTestBusy(false);
    }
  }, []);

  const pararSpikeB = useCallback(async () => {
    setTestBusy(true);
    try {
      if (roomRef.current && localTrackRef.current) {
        await unpublishTestTrack(roomRef.current, localTrackRef.current);
      }
      await roomRef.current?.disconnect().catch(() => {});
    } finally {
      roomRef.current = null;
      localTrackRef.current = null;
      setTestStatus("Teste parado.");
      setTestBusy(false);
    }
  }, []);

  const previaLigada = streamState === "streaming";
  const testandoVideo = localTrackRef.current !== null && testStatus !== null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>‹ Voltar</Text>
      </Pressable>

      <View style={styles.hero}>
        <Text style={styles.heroBadge}>● TESTE</Text>
        <Text style={styles.heroTitle}>Testes da ponte</Text>
        <Text style={styles.heroText}>
          Dois testes pequenos do passo 3 (óculos → LiveKit → web). Não mudam
          nada no app: só provam que cada lado da ponte funciona.
        </Text>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Spike A — frames dos óculos</Text>
        <Text style={styles.cardText}>
          Cria uma sessão com o óculos conectado e conta os frames por 10
          segundos. Óculos conectado:{" "}
          {connectedDevice ? connectedDevice.name : "nenhum"}.
        </Text>
        <Text style={styles.cardText}>
          Registro: {registrationState} · Óculos encontrados:{" "}
          {devices.length}
          {devices.length > 0
            ? ` (${devices
                .map((d) => `${d.name || d.identifier}: ${d.linkState}`)
                .join(", ")})`
            : ""}
        </Text>
        <Pressable
          style={[
            styles.refreshButton,
            (refreshing || !isConfigured) && styles.buttonDisabled,
          ]}
          onPress={() => void atualizarDispositivos()}
          disabled={refreshing || !isConfigured}
          accessibilityRole="button"
          accessibilityLabel="Atualizar lista de óculos"
        >
          <Text style={styles.refreshButtonText}>
            {refreshing ? "Atualizando…" : "Atualizar"}
          </Text>
        </Pressable>
        {previaLigada ? (
          <Text style={styles.warningText}>
            A prévia local está ligada. Pare o stream na tela dos óculos antes
            de rodar este teste.
          </Text>
        ) : null}
        <Pressable
          style={[
            styles.testButton,
            (probeBusy || !connectedDevice || previaLigada) &&
              styles.buttonDisabled,
          ]}
          onPress={() => void rodarSpikeA()}
          disabled={probeBusy || !connectedDevice || previaLigada}
          accessibilityRole="button"
          accessibilityLabel="Testar frames dos óculos"
        >
          {probeBusy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.testButtonText}>
              Testar frames dos óculos
            </Text>
          )}
        </Pressable>
        {probeResult ? (
          <View style={styles.resultBox}>
            <Text style={styles.resultText}>{probeResult}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Spike B — vídeo no LiveKit</Text>
        <Text style={styles.cardText}>
          Entra na sala life24h e publica um vídeo de teste (cor sólida, sem
          usar os óculos). Veja o resultado em http://localhost:3000/life24h
          no PC.
        </Text>
        <Pressable
          style={[styles.testButton, testBusy && styles.buttonDisabled]}
          onPress={() => void rodarSpikeB()}
          disabled={testBusy || testandoVideo}
          accessibilityRole="button"
          accessibilityLabel="Testar vídeo no LiveKit"
        >
          {testBusy && !testandoVideo ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.testButtonText}>Testar vídeo no LiveKit</Text>
          )}
        </Pressable>
        {testandoVideo ? (
          <Pressable
            style={[styles.stopButton, testBusy && styles.buttonDisabled]}
            onPress={() => void pararSpikeB()}
            disabled={testBusy}
            accessibilityRole="button"
            accessibilityLabel="Parar teste de vídeo"
          >
            <Text style={styles.stopButtonText}>Parar teste</Text>
          </Pressable>
        ) : null}
        {testStatus ? (
          <View style={styles.resultBox}>
            <Text style={styles.resultText}>{testStatus}</Text>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090f",
  },
  content: {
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
    backgroundColor: "rgba(139, 92, 246, 0.2)",
    borderRadius: 999,
    color: "#DDD6FE",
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
  card: {
    backgroundColor: "#11111a",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    marginTop: 16,
    padding: 16,
  },
  cardTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  cardText: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  warningText: {
    color: "#FBBF24",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
  },
  testButton: {
    alignItems: "center",
    backgroundColor: "#7C3AED",
    borderRadius: 999,
    marginTop: 16,
    paddingVertical: 16,
  },
  refreshButton: {
    alignItems: "center",
    backgroundColor: "#1F1F2E",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(196, 181, 253, 0.35)",
    marginTop: 12,
    paddingVertical: 10,
  },
  refreshButtonText: {
    color: "#C4B5FD",
    fontSize: 14,
    fontWeight: "700",
  },
  testButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  stopButton: {
    alignItems: "center",
    backgroundColor: "#DC2626",
    borderRadius: 999,
    marginTop: 12,
    paddingVertical: 16,
  },
  stopButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  resultBox: {
    backgroundColor: "#11111a",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    marginTop: 16,
    padding: 12,
  },
  resultText: {
    color: "#D4D4D8",
    fontSize: 13,
    lineHeight: 19,
  },
});
