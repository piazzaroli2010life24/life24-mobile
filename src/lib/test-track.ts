import { LocalVideoTrack, Track, type Room } from "livekit-client";
import { MediaStreamTrack } from "@livekit/react-native-webrtc";
import { createTestTrack, stopTestTrack } from "expo-glasses-livekit";

/**
 * Spike B (JS): embrulha o track de teste criado no Swift e publica na sala.
 *
 * O track nativo já existe em `localTracks` do WebRTC; aqui só criamos o
 * objeto JS correspondente (`MediaStreamTrack` → `LocalVideoTrack`) e pedimos
 * ao LiveKit para publicar, com a mesma chamada usada em `ao-vivo.tsx`.
 */
export async function publishTestTrack(room: Room): Promise<{
  trackId: string;
  localTrack: LocalVideoTrack;
}> {
  const { trackId } = await createTestTrack();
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
  });
  return { trackId, localTrack };
}

/**
 * Despublica o track de teste e para o gerador nativo.
 *
 * `stopOnUnpublish: false` de propósito: o `stop()` do JS tentaria parar o
 * track pelo módulo WebRTC, mas o track foi criado fora do fluxo normal
 * (sem capturador de câmera). A limpeza nativa é feita por `stopTestTrack`.
 */
export async function unpublishTestTrack(
  room: Room,
  localTrack: LocalVideoTrack,
): Promise<void> {
  await room.localParticipant.unpublishTrack(localTrack, false);
  await stopTestTrack();
}
