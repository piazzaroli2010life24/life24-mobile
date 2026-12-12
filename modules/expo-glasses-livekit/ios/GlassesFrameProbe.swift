import Foundation
import MWDATCore
import MWDATCamera
import CoreMedia

/// Erros do Spike A (prova de frames do DAT).
public enum ProbeError: LocalizedError {
  case alreadyRunning
  case sessionFailed(String)
  case streamFailed(String)

  public var errorDescription: String? {
    switch self {
    case .alreadyRunning:
      return "Já existe uma prova de frames em andamento."
    case .sessionFailed(let message):
      return "Não foi possível criar a sessão com os óculos: \(message)"
    case .streamFailed(let message):
      return "Não foi possível iniciar o stream dos óculos: \(message)"
    }
  }
}

/// Spike A — prova que o DAT SDK entrega frames brutos dos óculos.
///
/// Cria uma sessão DAT própria com o óculos informado (SpecificDeviceSelector),
/// inicia o stream (codec .raw, resolução medium, 24 fps), conta os frames
/// por ~10 segundos registrando largura, altura e formato de pixel de cada
/// frame no log (NSLog), depois para a sessão e devolve o resumo.
///
/// Segue o mesmo fluxo que o pacote expo-meta-wearables-dat usa na prévia
/// local (createSession → start → addCamera → stream.start()).
///
/// Nunca rode junto com a prévia local da tela de óculos: as duas sessões DAT
/// competiriam pelo mesmo óculos. Pare a prévia antes de rodar a prova.
/// A função também recusa se já houver uma prova em andamento.
@MainActor
public final class GlassesFrameProbe {
  public static let shared = GlassesFrameProbe()

  /// Duração da prova.
  private static let probeDurationNs: UInt64 = 10_000_000_000

  private var active = false
  private var frameCount = 0
  private var lastWidth = 0
  private var lastHeight = 0
  private var lastPixelFormat = ""

  private init() {}

  public func probe(deviceId: String) async throws -> [String: Any] {
    guard !active else { throw ProbeError.alreadyRunning }
    active = true
    defer { active = false }

    frameCount = 0
    lastWidth = 0
    lastHeight = 0
    lastPixelFormat = ""

    let session: DeviceSession
    do {
      session = try Wearables.shared.createSession(
        deviceSelector: SpecificDeviceSelector(device: deviceId)
      )
    } catch {
      throw ProbeError.sessionFailed(error.localizedDescription)
    }

    do {
      try session.start()

      // O addCamera pode retornar nil se for chamado no mesmo instante do
      // start(): a sessão muda de estado de forma assíncrona e, sem ceder a
      // MainActor, a transição nunca acontece. No fluxo do pacote Expo cada
      // etapa passa pela ponte JS e cede a fila naturalmente. Aqui tentamos
      // de novo algumas vezes, dormindo entre as tentativas (o sleep cede a
      // MainActor e deixa o SDK processar a transição).
      var camera: Camera?
      var lastState = "desconhecido"
      let stateToken = session.statePublisher.listen { state in
        Task { @MainActor in
          NSLog("[GlassesLiveKit] probe: estado da sessão = %@", String(describing: state))
        }
      }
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
          NSLog("[GlassesLiveKit] probe: addCamera ok na tentativa %d", attempt)
          break
        }
        lastState = "tentativa \(attempt) retornou nil"
        try await Task.sleep(nanoseconds: 500_000_000)
      }
      _ = stateToken
      guard let camera else {
        session.stop()
        throw ProbeError.streamFailed(
          "addCamera retornou nil em 10 tentativas (\(lastState))"
        )
      }
      let stream = camera.stream

      var frameToken: AnyListenerToken?
      frameToken = stream.videoFramePublisher.listen { [weak self] frame in
        Task { @MainActor [weak self] in
          self?.noteFrame(frame)
        }
      }

      stream.start()
      NSLog("[GlassesLiveKit] probe: stream iniciado, contando frames por 10 s")

      try await Task.sleep(nanoseconds: Self.probeDurationNs)

      frameToken = nil
      camera.stop()
      session.stop()

      NSLog(
        "[GlassesLiveKit] probe: fim — %d frames, último %dx%d formato=%@",
        frameCount, lastWidth, lastHeight, lastPixelFormat
      )
      return [
        "frames": frameCount,
        "width": lastWidth,
        "height": lastHeight,
        "pixelFormat": lastPixelFormat,
      ]
    } catch {
      session.stop()
      throw error
    }
  }

  private func noteFrame(_ frame: VideoFrame) {
    guard let imageBuffer = CMSampleBufferGetImageBuffer(frame.sampleBuffer) else {
      return
    }
    let width = CVPixelBufferGetWidth(imageBuffer)
    let height = CVPixelBufferGetHeight(imageBuffer)
    let format = fourCharCodeString(CVPixelBufferGetPixelFormatType(imageBuffer))

    frameCount += 1
    lastWidth = width
    lastHeight = height
    lastPixelFormat = format

    NSLog(
      "[GlassesLiveKit] probe frame #%d %dx%d formato=%@",
      frameCount, width, height, format
    )
  }

  /// Converte um OSType (ex.: kCVPixelFormatType_32BGRA) no texto de 4 letras.
  private func fourCharCodeString(_ code: OSType) -> String {
    let bytes: [UInt8] = [
      UInt8((code >> 24) & 0xff),
      UInt8((code >> 16) & 0xff),
      UInt8((code >> 8) & 0xff),
      UInt8(code & 0xff),
    ]
    return String(bytes: bytes, encoding: .ascii) ?? String(format: "0x%08x", code)
  }
}
