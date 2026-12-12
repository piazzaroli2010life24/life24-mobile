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
/**
 * Liga a sessão dos óculos ANTES de entrar na sala, igual ao teste de
 * frames (Spike A), que entrega imagem. Em 2026-12-12, ligar a sessão
 * já dentro da sala resultava em vídeo publicado sem nenhum quadro.
 */
export async function iniciarOculosAoVivo(
  deviceId: string,
): Promise<string> {
  const { trackId } = await startGlassesLive(deviceId);
  return trackId;
}

export async function publishGlassesTrack(
  room: Room,
  trackId: string,
): Promise<{
  trackId: string;
  localTrack: LocalVideoTrack;
}> {
  try {
    const mediaStreamTrack = new MediaStreamTrack({
      id: trackId,
      kind: "video",
      enabled: true,
      readyState: "live",
      remote: false,
    });
    const localTrack = new LocalVideoTrack(mediaStreamTrack);
    await room.localParticipant.publishTrack(localTrack, {
      source: Track.Source.Camera,
      // Publicação igual à do teste das cores (Spike B), que funciona.
      // Em 2026-12-12 o ao vivo com simulcast desligado e taxa forçada
      // de 3,5 Mbps entrou na sala mas não enviou nenhum quadro
      // (framesEncoded 0), enquanto os dois spikes isolados funcionavam.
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
