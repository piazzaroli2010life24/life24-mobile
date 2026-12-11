import Foundation
import LiveKitWebRTC
import ExpoModulesCore
import React

/// Erros do Spike B (prova de injeção no LiveKit).
public enum TestTrackError: LocalizedError {
  case alreadyActive
  case moduleNotFound
  case factoryNotFound
  case localTracksNotFound

  public var errorDescription: String? {
    switch self {
    case .alreadyActive:
      return "Já existe um track de teste ativo. Pare o teste antes de criar outro."
    case .moduleNotFound:
      return "Módulo LKRNWebRTCModule não encontrado na ponte."
    case .factoryNotFound:
      return "peerConnectionFactory não encontrada no LKRNWebRTCModule."
    case .localTracksNotFound:
      return "localTracks não encontrado no LKRNWebRTCModule."
    }
  }
}

/// Spike B — prova que dá para injetar frames no LiveKit.
///
/// Cria uma LKRTCVideoSource + LKRTCVideoTrack próprios a partir da
/// peerConnectionFactory do LKRNWebRTCModule em execução, registra o track
/// em localTracks (para o JS conseguir publicar com `publishTrack`) e empurra
/// frames de cor sólida gerados em Swift (~10 fps) na fonte. As cores mudam
/// a cada segundo, para ficar visível na web que o vídeo está ao vivo.
///
/// Segue o mesmo padrão que o próprio @livekit/react-native-webrtc usa no
/// LKRNScreenCapturer: `LKRTCCVPixelBuffer(pixelBuffer:)` →
/// `LKRTCVideoFrame(buffer:rotation:timeStampNs:)` →
/// `source.capturer(capturer, didCapture: frame)`.
///
/// Atenção: os símbolos Swift do WebRTC (`LKRTCVideoCapturer`,
/// `LKRTCCVPixelBuffer`, `LKRTCVideoFrame`, `videoSource()`,
/// `videoTrack(with:trackId:)`) seguem a API Objective-C pública
/// do fork LiveKit (prefixo LK) e o padrão do `LKRNScreenCapturer.m`.
/// Corrigido após o primeiro build EAS: `LKRTCVPixelBuffer` não existe,
/// o nome certo é `LKRTCCVPixelBuffer`; e `AppContext.reactBridge` é
/// internal no expo-modules-core 58, então o módulo é obtido pela API
/// pública `nativeModule(named:)`.
public final class TestVideoTrack {
  public static let shared = TestVideoTrack()

  private static let width = 640
  private static let height = 360
  private static let frameIntervalMs = 100

  /// Cores em BGRA (UInt32 little-endian: A R G B), trocando a cada segundo.
  private static let colors: [UInt32] = [
    0xFFFF00FF, // magenta
    0xFF00FFFF, // ciano
    0xFF00FF00, // verde
    0xFFFFFF00, // amarelo
  ]

  private var capturer: LKRTCVideoCapturer?
  private var videoSource: LKRTCVideoSource?
  private var videoTrack: LKRTCVideoTrack?
  private var webrtcModule: NSObject?
  private var trackId: String?
  private var timer: DispatchSourceTimer?
  private var frameIndex = 0
  private var startTimeNs: Int64 = 0

  private init() {}

  /// Cria o track de teste e começa a empurrar frames. Roda na main thread
  /// (o acesso à ponte e à factory é feito por aqui).
  public func create(appContext: AppContext?) throws -> [String: Any] {
    guard trackId == nil else { throw TestTrackError.alreadyActive }
    // O módulo se registra no React Native com o nome da classe
    // (RCT_EXPORT_MODULE() sem nome explícito em LKRNWebRTCModule.m).
    // AppContext.reactBridge é internal no expo-modules-core 58, então
    // o acesso ao módulo é feito pela API pública nativeModule(named:).
    guard let module: NSObject = appContext?.nativeModule(named: "LKRNWebRTCModule") else {
      throw TestTrackError.moduleNotFound
    }
    guard let factory = module.value(forKey: "peerConnectionFactory") as? LKRTCPeerConnectionFactory else {
      throw TestTrackError.factoryNotFound
    }
    guard let localTracks = module.value(forKey: "localTracks") as? NSMutableDictionary else {
      throw TestTrackError.localTracksNotFound
    }

    let source = factory.videoSource()
    let id = UUID().uuidString
    let track = factory.videoTrack(with: source, trackId: id)
    localTracks[id] = track

    let capturer = LKRTCVideoCapturer(delegate: source)

    self.videoSource = source
    self.videoTrack = track
    self.capturer = capturer
    self.webrtcModule = module
    self.trackId = id
    self.frameIndex = 0
    self.startTimeNs = Int64(DispatchTime.now().uptimeNanoseconds)

    startTimer()
    NSLog("[GlassesLiveKit] test track criado: %@", id)
    return ["trackId": id]
  }

  /// Para de empurrar frames e remove o track de `localTracks`.
  public func stop() {
    timer?.cancel()
    timer = nil
    if let id = trackId,
       let localTracks = webrtcModule?.value(forKey: "localTracks") as? NSMutableDictionary {
      localTracks.removeObject(forKey: id)
    }
    capturer = nil
    videoSource = nil
    videoTrack = nil
    webrtcModule = nil
    trackId = nil
    NSLog("[GlassesLiveKit] test track parado")
  }

  private func startTimer() {
    let queue = DispatchQueue(label: "expo.glasses-livekit.testtrack")
    let timer = DispatchSource.makeTimerSource(queue: queue)
    timer.schedule(deadline: .now(), repeating: .milliseconds(Self.frameIntervalMs))
    timer.setEventHandler { [weak self] in
      self?.pushFrame()
    }
    timer.resume()
    self.timer = timer
  }

  private func pushFrame() {
    guard let source = videoSource, let capturer = capturer else { return }
    let width = Self.width
    let height = Self.height

    var pixelBuffer: CVPixelBuffer?
    let status = CVPixelBufferCreate(
      kCFAllocatorDefault, width, height, kCVPixelFormatType_32BGRA, nil, &pixelBuffer
    )
    guard status == kCVReturnSuccess, let buffer = pixelBuffer else { return }

    CVPixelBufferLockBaseAddress(buffer, [])
    if let base = CVPixelBufferGetBaseAddress(buffer) {
      let bytesPerRow = CVPixelBufferGetBytesPerRow(buffer)
      let color = Self.colors[(frameIndex / 10) % Self.colors.count]
      for y in 0..<height {
        let row = base.advanced(by: y * bytesPerRow).assumingMemoryBound(to: UInt32.self)
        for x in 0..<width {
          row[x] = color
        }
      }
    }
    CVPixelBufferUnlockBaseAddress(buffer, [])

    let rtcBuffer = LKRTCCVPixelBuffer(pixelBuffer: buffer)
    let timestampNs = Int64(DispatchTime.now().uptimeNanoseconds) - startTimeNs
    let frame = LKRTCVideoFrame(buffer: rtcBuffer, rotation: ._0, timeStampNs: timestampNs)
    source.capturer(capturer, didCapture: frame)
    frameIndex += 1
  }
}
