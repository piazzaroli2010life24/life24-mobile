import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { EMWDATStreamView } from "@chrisgocode/expo-meta-wearables-dat";
import type {
  Device,
  DeviceSessionErrorCode,
  PhotoData,
  RegistrationState,
  StreamSessionError,
  StreamSessionState,
} from "@chrisgocode/expo-meta-wearables-dat";
import { useMetaGlasses } from "@/hooks/useMetaGlasses";

// Prévia local da câmera dos óculos Ray-Ban Meta, usando o pacote
// @chrisgocode/expo-meta-wearables-dat 2.2.0 / DAT SDK 1.0 (sessão:
// createSession -> startSession -> addCameraToSession, e
// EMWDATStreamView para
// mostrar o vídeo). O vídeo fica só neste aparelho: NÃO vai ao
// vivo para a web. O ao vivo pelos óculos (ponte para o LiveKit)
// é o passo 3 e ainda não existe.
const STREAM_CONFIG = { resolution: "medium", frameRate: 24 } as const;

const REGISTRATION_LABELS: Record<RegistrationState, string> = {
  unavailable: "SDK indisponível",
  available: "Não registrado",
  registering: "Registrando…",
  registered: "Registrado",
};

const STREAM_LABELS: Record<StreamSessionState, string> = {
  stopped: "Parado",
  waitingForDevice: "Aguardando os óculos…",
  starting: "Iniciando…",
  streaming: "Transmitindo",
  paused: "Pausado",
  stopping: "Parando…",
  started: "Transmitindo",
  closed: "Parado",
};

function deviceTypeLabel(device: Device): string {
  switch (device.deviceType) {
    case "rayBanMeta":
      return "Ray-Ban Meta";
    case "oakleyMetaHSTN":
      return "Oakley Meta HSTN";
    case "oakleyMetaVanguard":
      return "Oakley Meta Vanguard";
    case "metaRayBanDisplay":
      return "Meta Ray-Ban Display";
    case "rayBanMetaOptics":
      return "Ray-Ban Meta Optics";
    default:
      return "Óculos";
  }
}

function linkStateLabel(device: Device): string {
  switch (device.linkState) {
    case "connected":
      return "Conectado";
    case "connecting":
      return "Conectando…";
    default:
      return "Desconectado";
  }
}

function compatibilityLabel(device: Device): string | null {
  switch (device.compatibility) {
    case "compatible":
      return "Compatível";
    case "deviceUpdateRequired":
      return "Óculos precisa de atualização";
    case "sdkUpdateRequired":
      return "SDK precisa de atualização";
    case "undefined":
      return "Compatibilidade desconhecida";
    default:
      return null;
  }
}

function streamErrorMessage(error: StreamSessionError): string {
  switch (error.type) {
    case "deviceNotFound":
      return "Óculos não encontrado. Verifique se ele está pareado no app Meta AI.";
    case "deviceNotConnected":
      return "Óculos desconectado. Ligue os óculos e aproxime do iPhone.";
    case "timeout":
      return "Tempo esgotado ao conectar aos óculos. Tente de novo.";
    case "videoStreamingError":
      return "Erro no vídeo dos óculos. Tente parar e iniciar o stream de novo.";
    case "permissionDenied":
      return "Permissão da câmera dos óculos negada. Libere no app Meta AI e tente de novo.";
    case "hingesClosed":
      return "Abra as hastes dos óculos para transmitir.";
    case "thermalCritical":
      return "Os óculos esquentaram demais e a transmissão parou. Deixe esfriar e tente de novo.";
    default:
      return "Erro interno ao transmitir. Tente de novo.";
  }
}

function sessionErrorMessage(
  error: DeviceSessionErrorCode,
  message?: string,
): string {
  switch (error) {
    case "noEligibleDevice":
      return "Nenhum óculos disponível para a sessão. Ligue os óculos e toque em Atualizar.";
    case "sessionAlreadyStopped":
      return "A sessão já tinha parado.";
    case "sessionAlreadyExists":
      return "Já existe uma sessão aberta.";
    case "sessionIdle":
      return "A sessão ainda não começou.";
    case "capabilityAlreadyActive":
      return "O stream já estava ativo.";
    case "capabilityNotFound":
      return "O stream não foi encontrado na sessão.";
    default:
      return message || "Erro inesperado na sessão dos óculos.";
  }
}

export default function OculosScreen() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoMessage, setPhotoMessage] = useState<string | null>(null);
  const [lastPhoto, setLastPhoto] = useState<PhotoData | null>(null);
  const sessionRef = useRef<string | null>(null);

  const {
    isConfigured,
    isConfiguring,
    configError,
    registrationState,
    permissionStatus,
    devices,
    deviceSessionErrors,
    streamState,
    sdkReady,
    sdkError,
    configure,
    checkPermissionStatus,
    requestPermission,
    refreshDevices,
    startRegistration,
    createSession,
    startSession,
    stopSession,
    addCameraToSession,
    capturePhoto,
  } = useMetaGlasses({
    // O app já configura o SDK na abertura (_layout.tsx). Para não
    // chamar configure() duas vezes ao mesmo tempo, o hook não
    // configura sozinho: a tela sincroniza no efeito abaixo, quando
    // o SDK global fica pronto.
    autoConfig: false,
    onPhotoCaptured: (photo) => {
      setLastPhoto(photo);
      setPhotoMessage(`Foto salva no aparelho: ${photo.filePath}`);
    },
    onStreamError: (streamError) => {
      setError(streamErrorMessage(streamError));
    },
  });

  // Sincroniza o estado do hook com o SDK já configurado na abertura.
  useEffect(() => {
    if (sdkReady && !isConfigured) {
      void configure().catch((err: unknown) => {
        console.error("Erro ao sincronizar o SDK dos óculos:", err);
      });
    }
  }, [sdkReady, isConfigured, configure]);

  // Atualiza a permissão da câmera quando o SDK fica pronto.
  useEffect(() => {
    if (isConfigured) {
      void checkPermissionStatus("camera").catch(() => {});
    }
  }, [isConfigured, checkPermissionStatus]);

  // Para a sessão ao sair da tela.
  useEffect(() => {
    return () => {
      const id = sessionRef.current;
      if (id) {
        sessionRef.current = null;
        void stopSession(id).catch(() => {});
      }
    };
  }, [stopSession]);

  const connectedDevice = devices.find(
    (device) => device.linkState === "connected",
  );

  const sessionError = sessionId
    ? deviceSessionErrors[sessionId]
    : undefined;

  const iniciarStream = useCallback(async () => {
    if (busy) {
      return;
    }
    setError(null);
    setPhotoMessage(null);
    setBusy(true);
    try {
      if (!isConfigured) {
        throw new Error(
          "SDK dos óculos ainda não está pronto. Aguarde um pouco e tente de novo.",
        );
      }
      if (registrationState !== "registered") {
        throw new Error(
          "Os óculos ainda não estão registrados. Toque em Registrar óculos.",
        );
      }
      if (!connectedDevice) {
        throw new Error(
          "Nenhum óculos conectado. Ligue os óculos, aproxime do iPhone e toque em Atualizar.",
        );
      }
      if (permissionStatus !== "granted") {
        const result = await requestPermission("camera");
        if (result !== "granted") {
          throw new Error(
            "Permissão da câmera dos óculos negada. Libere no app Meta AI e tente de novo.",
          );
        }
      }
      // Atualiza a lista antes de criar a sessão e usa o óculos
      // conectado explicitamente: a seleção automática do SDK pode
      // falhar com "No eligible device" mesmo com o óculos listado
      // e conectado. Se a primeira tentativa falhar por isso, espera
      // um pouco e tenta uma vez só com o mesmo óculos.
      await refreshDevices();
      let id: string;
      try {
        id = await createSession(connectedDevice.identifier);
      } catch (err) {
        const message = err instanceof Error ? err.message : "";
        if (!message.toLowerCase().includes("eligible")) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 2000));
        id = await createSession(connectedDevice.identifier);
      }
      sessionRef.current = id;
      setSessionId(id);
      await startSession(id);
      await addCameraToSession(id, {
        ...STREAM_CONFIG,
        deviceId: connectedDevice.identifier,
      });
    } catch (err) {
      // Se a sessão foi criada, para ela para não deixar lixo aberto.
      if (sessionRef.current) {
        await stopSession(sessionRef.current).catch(() => {});
        sessionRef.current = null;
        setSessionId(null);
      }
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível iniciar o stream dos óculos.",
      );
    } finally {
      setBusy(false);
    }
  }, [
    busy,
    isConfigured,
    registrationState,
    connectedDevice,
    permissionStatus,
    requestPermission,
    refreshDevices,
    createSession,
    startSession,
    addCameraToSession,
    stopSession,
  ]);

  const pararStream = useCallback(async () => {
    const id = sessionRef.current;
    sessionRef.current = null;
    setSessionId(null);
    if (id) {
      await stopSession(id).catch(() => {});
    }
  }, [stopSession]);

  const tirarFoto = useCallback(async () => {
    setPhotoMessage(null);
    try {
      await capturePhoto("jpeg");
      setPhotoMessage("Capturando foto…");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível tirar a foto.",
      );
    }
  }, [capturePhoto]);

  const registrarOculos = useCallback(async () => {
    setError(null);
    try {
      await startRegistration();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível abrir o registro. Abra o app Meta AI e verifique o pareamento.",
      );
    }
  }, [startRegistration]);

  const pedirPermissao = useCallback(async () => {
    setError(null);
    try {
      const result = await requestPermission("camera");
      if (result !== "granted") {
        setError(
          "Permissão da câmera dos óculos negada. Libere no app Meta AI e tente de novo.",
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível pedir a permissão da câmera.",
      );
    }
  }, [requestPermission]);

  const atualizarDispositivos = useCallback(async () => {
    setError(null);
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

  const transmitindo = streamState === "streaming";
  const photoUri = lastPhoto
    ? lastPhoto.filePath.startsWith("file://")
      ? lastPhoto.filePath
      : `file://${lastPhoto.filePath}`
    : null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Text style={styles.backButtonText}>‹ Voltar</Text>
      </Pressable>

      <View style={styles.hero}>
        <Text style={styles.heroBadge}>● ÓCULOS</Text>
        <Text style={styles.heroTitle}>Câmera dos óculos</Text>
        <Text style={styles.heroText}>
          Veja aqui o que os óculos Ray-Ban Meta estão filmando. Esta é
          uma prévia local, só dentro do app — ainda não vai ao vivo
          para a web.
        </Text>
      </View>

      {sdkError && !sdkReady ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            Óculos Meta não conectado: {sdkError}
          </Text>
        </View>
      ) : null}

      {configError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            Erro ao preparar os óculos: {configError.message}
          </Text>
        </View>
      ) : null}

      <View style={styles.statusCard}>
        <Text style={styles.statusTitle}>Estado dos óculos</Text>

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>SDK</Text>
          <Text style={styles.statusValue}>
            {isConfiguring
              ? "Configurando…"
              : isConfigured
                ? "Pronto"
                : "Aguardando…"}
          </Text>
        </View>

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Registro</Text>
          <Text style={styles.statusValue}>
            {REGISTRATION_LABELS[registrationState]}
          </Text>
        </View>

        {registrationState === "available" ? (
          <Pressable
            style={styles.smallButton}
            onPress={() => void registrarOculos()}
            accessibilityRole="button"
            accessibilityLabel="Registrar óculos"
          >
            <Text style={styles.smallButtonText}>Registrar óculos</Text>
          </Pressable>
        ) : null}

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Permissão da câmera</Text>
          <Text style={styles.statusValue}>
            {permissionStatus === "granted" ? "Permitida" : "Negada"}
          </Text>
        </View>

        {registrationState === "registered" &&
        permissionStatus !== "granted" ? (
          <Pressable
            style={styles.smallButton}
            onPress={() => void pedirPermissao()}
            accessibilityRole="button"
            accessibilityLabel="Pedir permissão da câmera"
          >
            <Text style={styles.smallButtonText}>Pedir permissão</Text>
          </Pressable>
        ) : null}

        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Óculos</Text>
          <Text style={styles.statusValue}>
            {devices.length === 0
              ? "Nenhum encontrado"
              : `${devices.length} encontrado(s)`}
          </Text>
        </View>

        {devices.map((device) => {
          const compatibility = compatibilityLabel(device);
          return (
            <View key={device.identifier} style={styles.deviceRow}>
              <Text style={styles.deviceName}>
                {device.name || deviceTypeLabel(device)}
              </Text>
              <Text style={styles.deviceDetail}>
                {deviceTypeLabel(device)} · {linkStateLabel(device)}
              </Text>
              {compatibility ? (
                <Text style={styles.deviceDetail}>{compatibility}</Text>
              ) : null}
            </View>
          );
        })}

        <Pressable
          style={[
            styles.smallButton,
            (refreshing || !isConfigured || busy) && styles.buttonDisabled,
          ]}
          onPress={() => void atualizarDispositivos()}
          disabled={!isConfigured || busy || refreshing}
          accessibilityRole="button"
          accessibilityLabel="Atualizar lista de óculos"
        >
          <Text style={styles.smallButtonText}>
            {refreshing ? "Atualizando…" : "Atualizar"}
          </Text>
        </Pressable>
      </View>

      <View style={styles.streamBox}>
        <EMWDATStreamView
          isActive={transmitindo}
          resizeMode="contain"
          style={styles.streamView}
        />
        {!transmitindo ? (
          <View style={styles.streamPlaceholder}>
            <Text style={styles.streamPlaceholderText}>
              {STREAM_LABELS[streamState]}
            </Text>
            <Text style={styles.streamPlaceholderHint}>
              {sessionId
                ? "Aguardando o vídeo dos óculos…"
                : "Toque em Iniciar stream dos óculos para ver a câmera aqui."}
            </Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.streamStateText}>
        Estado do stream: {STREAM_LABELS[streamState]}
      </Text>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {sessionError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            {sessionErrorMessage(sessionError.error, sessionError.message)}
          </Text>
        </View>
      ) : null}

      <Pressable
        style={[
          styles.startButton,
          (busy || sessionId !== null || !isConfigured) &&
            styles.buttonDisabled,
        ]}
        onPress={() => void iniciarStream()}
        disabled={busy || sessionId !== null || !isConfigured}
        accessibilityRole="button"
        accessibilityLabel="Iniciar stream dos óculos"
      >
        {busy ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.startButtonText}>
            Iniciar stream dos óculos
          </Text>
        )}
      </Pressable>

      <Pressable
        style={[
          styles.stopButton,
          (busy || sessionId === null) && styles.buttonDisabled,
        ]}
        onPress={() => void pararStream()}
        disabled={busy || sessionId === null}
        accessibilityRole="button"
        accessibilityLabel="Parar stream dos óculos"
      >
        <Text style={styles.stopButtonText}>Parar stream</Text>
      </Pressable>

      <Pressable
        style={[
          styles.photoButton,
          (busy || !transmitindo) && styles.buttonDisabled,
        ]}
        onPress={() => void tirarFoto()}
        disabled={busy || !transmitindo}
        accessibilityRole="button"
        accessibilityLabel="Tirar foto com os óculos"
      >
        <Text style={styles.photoButtonText}>Tirar foto</Text>
      </Pressable>
      {!transmitindo ? (
        <Text style={styles.photoHint}>
          A foto só funciona com o stream transmitindo. Estado atual:{" "}
          {STREAM_LABELS[streamState]}. Se você minimizou o app, o stream
          pausa: pare e inicie de novo.
        </Text>
      ) : null}

      {photoMessage ? (
        <View style={styles.photoBox}>
          <Text style={styles.photoText}>{photoMessage}</Text>
          {photoUri ? (
            <Image
              source={{ uri: photoUri }}
              style={styles.photoPreview}
              contentFit="contain"
            />
          ) : null}
        </View>
      ) : null}

      <Text style={styles.hint}>
        O vídeo fica só no seu iPhone. Para transmitir ao vivo para a
        web, use a aba Life24h → Entrar ao vivo (câmera do iPhone). O
        ao vivo pelos óculos vem depois.
      </Text>

      <Pressable
        style={styles.bridgeButton}
        onPress={() => router.push("/teste-ponte")}
        accessibilityRole="button"
        accessibilityLabel="Testar ponte óculos para LiveKit"
      >
        <Text style={styles.bridgeButtonText}>
          Testar ponte (óculos → ao vivo)
        </Text>
      </Pressable>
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
  statusCard: {
    backgroundColor: "#11111a",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    marginTop: 16,
    padding: 16,
  },
  statusTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 6,
  },
  statusLabel: {
    color: "#A1A1AA",
    fontSize: 14,
  },
  statusValue: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "right",
  },
  smallButton: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    borderRadius: 10,
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  deviceRow: {
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    borderRadius: 12,
    marginTop: 8,
    padding: 12,
  },
  deviceName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  deviceDetail: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  streamBox: {
    aspectRatio: 9 / 16,
    width: "100%",
    backgroundColor: "#1F1F28",
    borderRadius: 16,
    marginTop: 16,
    overflow: "hidden",
  },
  streamView: {
    flex: 1,
  },
  streamPlaceholder: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "rgba(9, 9, 15, 0.7)",
    padding: 24,
  },
  streamPlaceholderText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  streamPlaceholderHint: {
    color: "#A1A1AA",
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  streamStateText: {
    color: "#A1A1AA",
    fontSize: 13,
    marginTop: 8,
    textAlign: "center",
  },
  startButton: {
    alignItems: "center",
    backgroundColor: "#7C3AED",
    borderRadius: 999,
    marginTop: 16,
    paddingVertical: 16,
  },
  startButtonText: {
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
  photoButton: {
    alignItems: "center",
    backgroundColor: "#27272A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 999,
    marginTop: 12,
    paddingVertical: 16,
  },
  photoButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  photoHint: {
    color: "#A1A1AA",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
    textAlign: "center",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  photoBox: {
    backgroundColor: "#11111a",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
    marginTop: 16,
    padding: 12,
  },
  photoText: {
    color: "#D4D4D8",
    fontSize: 13,
    lineHeight: 19,
  },
  photoPreview: {
    width: "100%",
    aspectRatio: 9 / 16,
    backgroundColor: "#1F1F28",
    borderRadius: 12,
    marginTop: 8,
  },
  hint: {
    color: "#71717A",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 16,
    textAlign: "center",
  },
  bridgeButton: {
    alignItems: "center",
    backgroundColor: "#27272A",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 999,
    marginTop: 12,
    paddingVertical: 16,
  },
  bridgeButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
});
