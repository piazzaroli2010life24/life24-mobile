export interface ProbeFramesResult {
    frames: number;
    width: number;
    height: number;
    pixelFormat: string;
}
export interface TestTrackResult {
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
