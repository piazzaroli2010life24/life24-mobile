import { requireNativeModule } from "expo-modules-core";

export interface ProbeFramesResult {
  frames: number;
  width: number;
  height: number;
  pixelFormat: string;
}

export interface TestTrackResult {
  trackId: string;
}

export interface GlassesLiveResult {
  trackId: string;
}

const ExpoGlassesLivekit = requireNativeModule("ExpoGlassesLivekit");

/**
 * Spike A — prova de frames do DAT.
 * Cria uma sessão com o óculos informado, conta frames por ~10 s e devolve
 * quantos frames chegaram, o tamanho e o formato de pixel.
 * Nunca rode junto com a prévia local da tela de óculos.
 */
export async function probeGlassesFrames(
  deviceId: string,
): Promise<ProbeFramesResult> {
  return ExpoGlassesLivekit.probeGlassesFrames(deviceId);
}

/**
 * Spike B — prova de injeção no LiveKit.
 * Cria um track de vídeo nativo (cor sólida, ~10 fps) e devolve o id dele.
 * O track fica registrado em `localTracks` do WebRTC para o JS publicar.
 */
export async function createTestTrack(): Promise<TestTrackResult> {
  return ExpoGlassesLivekit.createTestTrack();
}

/** Para o track de teste criado por `createTestTrack`. */
export async function stopTestTrack(): Promise<void> {
  return ExpoGlassesLivekit.stopTestTrack();
}

/**
 * Ponte completa — ao vivo com os óculos.
 * Cria a sessão DAT com o óculos informado e um track de vídeo nativo
 * alimentado pelos frames reais dos óculos. Devolve o id do track, que
 * fica registrado em `localTracks` do WebRTC para o JS publicar na sala.
 * Nunca rode junto com a prévia local da tela de óculos.
 */
export async function startGlassesLive(
  deviceId: string,
): Promise<GlassesLiveResult> {
  return ExpoGlassesLivekit.startGlassesLive(deviceId);
}

/** Para o ao vivo com os óculos criado por `startGlassesLive`. */
export async function stopGlassesLive(): Promise<void> {
  return ExpoGlassesLivekit.stopGlassesLive();
}
