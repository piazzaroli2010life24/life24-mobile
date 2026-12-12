import Foundation
import LiveKitWebRTC
import ExpoModulesCore
import React
import MWDATCore
import MWDATCamera
import CoreMedia

/// Erros da ponte completa óculos → LiveKit.
public enum GlassesLiveError: LocalizedError {
  case alreadyActive
  case moduleNotFound
  case factoryNotFound
  case localTracksNotFound
  case sessionFailed(String)
  case streamFailed(String)

  public var errorDescription: String? {
    switch self {
    case .alreadyActive:
      return "O ao vivo com os óculos já está ativo. Saia do ao vivo antes de entrar de novo."
    case .moduleNotFound:
      return "Módulo LKRNWebRTCModule não encontrado na ponte."
    case .factoryNotFound:
      return "peerConnectionFactory não encontrada no LKRNWebRTCModule."
    case .localTracksNotFound:
      return "localTracks não encontrado no LKRNWebRTCModule."
    case .sessionFailed(let message):
      return "Não foi possível criar a sessão com os óculos: \(message)"
    case .streamFailed(let message):
      return "Não foi possível iniciar o stream dos óculos: \(message)"
    }
  }
}

/// Ponte completa óculos → LiveKit (passo 3).
///
/// Junta os dois spikes provados em 2026-12-11:
/// - Spike A: o DAT SDK entrega frames brutos 504x896 no formato 420v
///   (NV12), que o WebRTC aceita direto, sem conversão.
/// - Spike B: uma LKRTCVideoSource própria, registrada em `localTracks`,
///   publica no LiveKit e aparece ao vivo na web.
///
/// `start` cria a sessão DAT com o óculos informado, cria o track nativo e
/// passa a empurrar cada frame dos óculos na fonte do WebRTC. O JS embrulha
/// o track (`MediaStreamTrack` → `LocalVideoTrack`) e publica na sala.
/// `stop` para o stream, a sessão e remove o track.
///
/// Nunca rode junto com a prévia local da tela de óculos: as duas sessões
/// DAT competiriam pelo mesmo óculos. Pare a prévia antes de entrar ao vivo.
@MainActor
public final class GlassesLiveTrack {
  public static let shared = GlassesLiveTrack()

  private var session: DeviceSession?
  private var camera: Camera?
  private var frameToken: AnyListenerToken?
  private var errorToken: AnyListenerToken?
  private var capturer: LKRTCVideoCapturer?
  private var videoSource: LKRTCVideoSource?
  private var videoTrack: LKRTCVideoTrack?
  private var webrtcModule: NSObject?
  private var trackId: String?
  private var frameCount = 0

  private init() {}

  /// Inicia a ponte e devolve o id do track nativo para o JS publicar.
  public func start(deviceId: String, appContext: AppContext?) async throws -> [String: Any] {
    guard trackId == nil else { throw GlassesLiveError.alreadyActive }

    // Track nativo a partir da factory do WebRTC em execução (Spike B).
    guard let module: NSObject = appContext?.nativeModule(named: "LKRNWebRTCModule") else {
      throw GlassesLiveError.moduleNotFound
    }
    guard let factory = module.value(forKey: "peerConnectionFactory") as? LKRTCPeerConnectionFactory else {
      throw GlassesLiveError.factoryNotFound
    }
    guard let localTracks = module.value(forKey: "localTracks") as? NSMutableDictionary else {
      throw GlassesLiveError.localTracksNotFound
    }

    let source = factory.videoSource()
    let id = UUID().uuidString
    let track = factory.videoTrack(with: source, trackId: id)
    localTracks[id] = track
    let capturer = LKRTCVideoCapturer(delegate: source)

    // Sessão DAT com o óculos (Spike A). O addCamera pode retornar nil se
    // for chamado no mesmo instante do start(): a sessão muda de estado de
    // forma assíncrona e, sem ceder a MainActor, a transição nunca
    // acontece. Tentamos de novo algumas vezes, dormindo entre as
    // tentativas (o sleep cede a MainActor).
    let session: DeviceSession
    do {
      session = try Wearables.shared.createSession(
        deviceSelector: SpecificDeviceSelector(device: deviceId)
      )
    } catch {
      localTracks.removeObject(forKey: id)
      throw GlassesLiveError.sessionFailed(error.localizedDescription)
    }

    do {
      try session.start()

      // Resolução ALTA (720x1280) com o DAT SDK 1.0: a partir do SDK 0.8
      // o vídeo dos óculos vem por Wi-Fi direto (com as permissões de rede
      // local/hotspot no app.json), não mais só por Bluetooth. No SDK 0.6
      // a alta abria mas não entregava frames (teste de 2026-12-11). Se
      // voltar a ficar preta, trocar .high por .medium aqui é o plano B.
      var camera: Camera?
      for attempt in 1...10 {
        camera = try session.addCamera(
          config: StreamConfiguration(
            videoCodec: .raw,
            audioCodec: nil,
            resolution: .high,
            frameRate: 24
          )
        )
        if camera != nil {
          NSLog("[GlassesLiveKit] live: addCamera ok na tentativa %d", attempt)
          break
        }
        try await Task.sleep(nanoseconds: 500_000_000)
      }
      guard let camera else {
        throw GlassesLiveError.streamFailed("addCamera retornou nil")
      }
      let stream = camera.stream

      // Cada frame dos óculos vai direto para a fonte do WebRTC. O formato
      // 420v (NV12) é aceito pelo LKRTCCVPixelBuffer sem conversão.
      // A closure captura source/capturer/startNs direto para não tocar no
      // estado da MainActor a cada frame.
      let startNs = Int64(DispatchTime.now().uptimeNanoseconds)
      frameCount = 0
      frameToken = stream.videoFramePublisher.listen { [weak self] frame in
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(frame.sampleBuffer) else {
          return
        }
        let rtcBuffer = LKRTCCVPixelBuffer(pixelBuffer: pixelBuffer)
        let timestampNs = Int64(DispatchTime.now().uptimeNanoseconds) - startNs
        let rtcFrame = LKRTCVideoFrame(
          buffer: rtcBuffer, rotation: ._0, timeStampNs: timestampNs
        )
        source.capturer(capturer, didCapture: rtcFrame)
        Task { @MainActor [weak self] in
          self?.frameCount += 1
        }
      }
      errorToken = stream.errorPublisher.listen { error in
        NSLog("[GlassesLiveKit] live: erro do stream: %@", String(describing: error))
      }

      stream.start()

      self.session = session
      self.camera = camera
      self.capturer = capturer
      self.videoSource = source
      self.videoTrack = track
      self.webrtcModule = module
      self.trackId = id

      NSLog("[GlassesLiveKit] live iniciado, track %@", id)
      return ["trackId": id]
    } catch {
      frameToken = nil
      errorToken = nil
      session.stop()
      localTracks.removeObject(forKey: id)
      throw error
    }
  }

  /// Para a ponte: stream, sessão DAT e track nativo.
  public func stop() async {
    frameToken = nil
    errorToken = nil
    camera?.stop()
    session?.stop()
    if let id = trackId,
       let localTracks = webrtcModule?.value(forKey: "localTracks") as? NSMutableDictionary {
      localTracks.removeObject(forKey: id)
    }
    NSLog("[GlassesLiveKit] live parado após %d frames", frameCount)
    camera = nil
    session = nil
    capturer = nil
    videoSource = nil
    videoTrack = nil
    webrtcModule = nil
    trackId = nil
    frameCount = 0
  }
}
