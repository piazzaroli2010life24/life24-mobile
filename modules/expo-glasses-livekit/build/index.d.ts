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
/**
 * Spike A — prova de frames do DAT.
 * Cria uma sessão com o óculos informado, conta frames por ~10 s e devolve
 * quantos frames chegaram, o tamanho e o formato de pixel.
 * Nunca rode junto com a prévia local da tela de óculos.
 */
export declare function probeGlassesFrames(deviceId: string): Promise<ProbeFramesResult>;
/**
 * Spike B — prova de injeção no LiveKit.
 * Cria um track de vídeo nativo (cor sólida, ~10 fps) e devolve o id dele.
 * O track fica registrado em `localTracks` do WebRTC para o JS publicar.
 */
export declare function createTestTrack(): Promise<TestTrackResult>;
/** Para o track de teste criado por `createTestTrack`. */
export declare function stopTestTrack(): Promise<void>;
/**
 * Ponte completa — ao vivo com os óculos.
 * Cria a sessão DAT com o óculos informado e um track de vídeo nativo
 * alimentado pelos frames reais dos óculos. Devolve o id do track, que
 * fica registrado em `localTracks` do WebRTC para o JS publicar na sala.
 * Nunca rode junto com a prévia local da tela de óculos.
 */
export declare function startGlassesLive(deviceId: string): Promise<GlassesLiveResult>;
/** Para o ao vivo com os óculos criado por `startGlassesLive`. */
export declare function stopGlassesLive(): Promise<void>;
