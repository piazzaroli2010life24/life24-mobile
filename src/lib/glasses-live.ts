import { LocalVideoTrack, Track, type Room } from "livekit-client";
import { MediaStreamTrack } from "@livekit/react-native-webrtc";
import { startGlassesLive, stopGlassesLive } from "expo-glasses-livekit";

/**
 * Ponte completa (JS): inicia o ao vivo com os óculos no Swift e publica
 * o track na sala.
 *
 * O track nativo já existe em `localTracks` do WebRTC e já está recebendo
 * os frames reais dos óculos; aqui só criamos o objeto JS correspondente
 * (`MediaStreamTrack` → `LocalVideoTrack`) e pedimos ao LiveKit para
 * publicar. O áudio continua sendo o microfone do iPhone.
 */
export async function publishGlassesTrack(
  room: Room,
  deviceId: string,
): Promise<{
  trackId: string;
  localTrack: LocalVideoTrack;
}> {
  const { trackId } = await startGlassesLive(deviceId);
  try {
    const mediaStreamTrack = new MediaStreamTrack({
      id: trackId,
      kind: "video",
      enabled: true,
      readyState: "live",
      remote: false,
    });
    const localTrack = new LocalVideoTrack(mediaStreamTrack);
    // Informa o tamanho da imagem dos óculos (resolução média 504x896).
    // Sem isso o LiveKit reclama "could not determine track dimensions"
    // a cada entrada ao vivo. É só um aviso, mas some com esta linha.
    localTrack.dimensions = { width: 504, height: 896 };
    await room.localParticipant.publishTrack(localTrack, {
      source: Track.Source.Camera,
      // Qualidade máxima: sem camadas simulcast (a web recebe a imagem
      // cheia) e taxa de dados alta para não pixelar. Se a rede apertar,
      // prefere baixar a fluidez a borrar a imagem.
      simulcast: false,
      videoEncoding: { maxBitrate: 3_500_000, maxFramerate: 24 },
      degradationPreference: "maintain-resolution",
    });
    return { trackId, localTrack };
  } catch (err) {
    // Se publicar falhar, para a ponte nativa para não deixar a sessão
    // dos óculos aberta sem ninguém assistindo.
    await stopGlassesLive().catch(() => {});
    throw err;
  }
}

/**
 * Despublica o track dos óculos e para a ponte nativa.
 *
 * `stopOnUnpublish: false` de propósito: o `stop()` do JS tentaria parar o
 * track pelo módulo WebRTC, mas o track foi criado fora do fluxo normal
 * (sem capturador de câmera). A limpeza nativa é feita por
 * `stopGlassesLive`.
 */
export async function unpublishGlassesTrack(
  room: Room,
  localTrack: LocalVideoTrack,
): Promise<void> {
  await room.localParticipant.unpublishTrack(localTrack, false);
  await stopGlassesLive();
}

/** Para a ponte nativa mesmo sem track publicado (limpeza de segurança). */
export async function pararOculosAoVivo(): Promise<void> {
  await stopGlassesLive();
}
