# expo-glasses-livekit

Módulo local Expo com os dois testes pequenos (spikes) da ponte
óculos Ray-Ban Meta → LiveKit do LIFE24h. Somente iOS e somente testes —
não usar em produção.

## O que cada função faz

### Spike A — `probeGlassesFrames(deviceId)`

Prova que o DAT SDK entrega os frames brutos dos óculos. Cria uma sessão DAT
própria com o óculos informado (`SpecificDeviceSelector`), inicia o stream
(codec `.raw`, resolução `medium`, 24 fps), conta os frames por ~10 segundos
registrando largura, altura e formato de pixel de cada frame no log (NSLog),
depois para a sessão e devolve `{ frames, width, height, pixelFormat }`.

**Nunca rode junto com a prévia local da tela de óculos**: as duas sessões DAT
competiriam pelo mesmo óculos. Pare a prévia antes de rodar a prova.

### Spike B — `createTestTrack()` / `stopTestTrack()`

Prova que dá para injetar frames no LiveKit. Cria uma `LKRTCVideoSource` +
`LKRTCVideoTrack` próprios a partir da `peerConnectionFactory` do
`LKRNWebRTCModule` em execução, registra o track em `localTracks` (para o JS
publicar com `publishTrack`) e empurra frames de cor sólida gerados em Swift
(~10 fps, 640x360). As cores mudam a cada segundo, para ficar visível na web
que o vídeo está ao vivo.

## Estrutura

- `ios/ExpoGlassesLivekitModule.swift` — definição do módulo Expo.
- `ios/GlassesFrameProbe.swift` — Spike A.
- `ios/TestVideoTrack.swift` — Spike B.
- `src/index.ts` — tipos e funções JS.
- `build/` — saída compilada do JS, **commitada de propósito**: o `main` do
  `package.json` aponta para `build/index.js`, então o app funciona logo após
  o `npm install`, sem precisar rodar build do módulo. Para regenerar:
  `npm run build` dentro desta pasta (precisa de `expo-module-scripts`
  instalado).

## Por que os símbolos Swift podem precisar de ajuste

Os símbolos do DAT SDK (`Wearables.shared.createSession`,
`SpecificDeviceSelector`, `session.addStream`, `StreamSessionConfig`,
`VideoFrame.sampleBuffer`) foram conferidos no código do
`expo-meta-wearables-dat` 1.3.0, que compila contra o DAT 0.6.

Já os símbolos Swift do WebRTC (`LKRTCVideoCapturer(delegate:)`,
`LKRTCVPixelBuffer(pixelBuffer:)`, `LKRTCVideoFrame(buffer:rotation:timeStampNs:)`,
`factory.videoSource()`, `factory.videoTrack(with:trackId:)`,
`source.capturer(_:didCapture:)`) foram inferidos da API Objective-C pública
do fork LiveKit (prefixo LK) e do padrão do `LKRNScreenCapturer.m` do
`@livekit/react-native-webrtc` 150.2.0 — não há fonte Swift publicada para
conferir. Se o build EAS falhar nesses símbolos, o ajuste é nesses pontos
(`ios/TestVideoTrack.swift`).
