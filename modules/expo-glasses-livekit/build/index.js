"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stopTestTrack = exports.createTestTrack = exports.probeGlassesFrames = void 0;
const expo_modules_core_1 = require("expo-modules-core");
const ExpoGlassesLivekit = (0, expo_modules_core_1.requireNativeModule)("ExpoGlassesLivekit");
/**
 * Spike A — prova de frames do DAT.
 * Cria uma sessão com o óculos informado, conta frames por ~10 s e devolve
 * quantos frames chegaram, o tamanho e o formato de pixel.
 * Nunca rode junto com a prévia local da tela de óculos.
 */
async function probeGlassesFrames(deviceId) {
    return ExpoGlassesLivekit.probeGlassesFrames(deviceId);
}
exports.probeGlassesFrames = probeGlassesFrames;
/**
 * Spike B — prova de injeção no LiveKit.
 * Cria um track de vídeo nativo (cor sólida, ~10 fps) e devolve o id dele.
 * O track fica registrado em `localTracks` do WebRTC para o JS publicar.
 */
async function createTestTrack() {
    return ExpoGlassesLivekit.createTestTrack();
}
exports.createTestTrack = createTestTrack;
/** Para o track de teste criado por `createTestTrack`. */
async function stopTestTrack() {
    return ExpoGlassesLivekit.stopTestTrack();
}
exports.stopTestTrack = stopTestTrack;
