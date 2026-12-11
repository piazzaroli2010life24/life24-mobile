import ExpoModulesCore

/// Módulo local Expo da ponte óculos → LiveKit.
///
/// - Spike A (`probeGlassesFrames`): prova que o DAT SDK entrega os frames
///   brutos dos óculos (ver `GlassesFrameProbe.swift`).
/// - Spike B (`createTestTrack` / `stopTestTrack`): prova que dá para injetar
///   frames no LiveKit (ver `TestVideoTrack.swift`).
/// - Ponte completa (`startGlassesLive` / `stopGlassesLive`): frames reais
///   dos óculos alimentando um track do LiveKit (ver `GlassesLiveTrack.swift`).
///
/// Somente iOS. O módulo não mexe em registro, permissões nem na tela de
/// óculos existente (`src/app/oculos.tsx`).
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

    // Ponte completa — ao vivo com os óculos. Cria a sessão DAT e o track
    // nativo; o JS publica o track na sala do LiveKit.
    AsyncFunction("startGlassesLive") { (deviceId: String) async throws -> [String: Any] in
      let appContext = self.appContext
      return try await GlassesLiveTrack.shared.start(
        deviceId: deviceId, appContext: appContext
      )
    }

    AsyncFunction("stopGlassesLive") { () async in
      await GlassesLiveTrack.shared.stop()
    }
  }
}
