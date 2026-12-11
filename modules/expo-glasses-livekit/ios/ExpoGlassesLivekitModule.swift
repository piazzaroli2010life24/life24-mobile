import ExpoModulesCore

/// Módulo local Expo com os dois spikes da ponte óculos → LiveKit.
///
/// - Spike A (`probeGlassesFrames`): prova que o DAT SDK entrega os frames
///   brutos dos óculos (ver `GlassesFrameProbe.swift`).
/// - Spike B (`createTestTrack` / `stopTestTrack`): prova que dá para injetar
///   frames no LiveKit (ver `TestVideoTrack.swift`).
///
/// Somente iOS e somente testes. O módulo não mexe em registro, permissões
/// nem na tela de óculos existente (`src/app/oculos.tsx`).
public class ExpoGlassesLivekitModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ExpoGlassesLivekit")

    // Spike A — prova de frames do DAT (óculos → frames brutos).
    AsyncFunction("probeGlassesFrames") { (deviceId: String) async throws -> [String: Any] in
      try await GlassesFrameProbe.shared.probe(deviceId: deviceId)
    }

    // Spike B — prova de injeção no LiveKit (frames → track publicado).
    // A criação do track toca na ponte React Native e na factory do WebRTC,
    // então roda na main thread.
    AsyncFunction("createTestTrack") { () async throws -> [String: Any] in
      try await MainActor.run {
        try TestVideoTrack.shared.create(appContext: self.appContext)
      }
    }

    AsyncFunction("stopTestTrack") { () in
      TestVideoTrack.shared.stop()
    }
  }
}
