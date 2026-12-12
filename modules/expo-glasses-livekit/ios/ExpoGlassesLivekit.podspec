require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

# Load the spm_dependency helper from React Native
react_native_path = File.join(
  File.dirname(`node --print "require.resolve('react-native/package.json')"`),
  "scripts/react_native_pods"
)

require react_native_path

Pod::Spec.new do |s|
  s.name           = 'ExpoGlassesLivekit'
  s.version        = package['version']
  s.summary        = package['description']
  s.description    = package['description']
  s.license        = package['license']
  s.author         = 'LIFE24h'
  s.homepage       = package['homepage']
  s.platforms      = { :ios => '17.2' }
  s.swift_version  = '5.9'
  s.source         = { :git => 'https://github.com/piazzaroli2010life24/life24-mobile' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # O app já usa @livekit/react-native-webrtc 150.2.0; esta dependência
  # garante a mesma versão do WebRTC (LiveKitWebRTC) neste módulo.
  s.dependency 'livekit-react-native-webrtc'

  # DAT SDK 1.0 (MWDATCore/MWDATCamera) via o pod EMWDAT
  # (@chrisgocode/expo-meta-wearables-dat).
  s.dependency 'EMWDAT'
  # NÃO declarar spm_dependency aqui: dois pods declarando o mesmo pacote SPM
  # quebram o build ("Umbrella for module 'EMWDAT' already covers this
  # directory"). O pod EMWDAT já traz o pacote meta-wearables-dat-ios e
  # os módulos MWDATCore/MWDATCamera continuam importáveis por aqui.

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule',
    # MWDATCore/MWDATCamera são frameworks dinâmicos do pacote SPM trazido
    # pelo pod EMWDAT, gerados na pasta compartilhada de produtos
    # ($(PODS_CONFIGURATION_BUILD_DIR)). Este módulo não declara
    # spm_dependency (ver acima), então precisa destes caminhos para o
    # compilador Swift resolver `import MWDATCore`/`import MWDATCamera`.
    # Sem isso: "Unable to resolve module dependency: 'MWDATCore'".
    # Explicit modules desligado neste target pelo mesmo motivo: o scanner
    # de módulos explícitos não enxerga produtos SPM de outro pod.
    'FRAMEWORK_SEARCH_PATHS' => '$(inherited) $(PODS_CONFIGURATION_BUILD_DIR)',
    'SWIFT_INCLUDE_PATHS' => '$(inherited) $(PODS_CONFIGURATION_BUILD_DIR)',
    'OTHER_LDFLAGS' => '$(inherited) -framework MWDATCore -framework MWDATCamera',
    'SWIFT_ENABLE_EXPLICIT_MODULES' => 'NO'
  }

  # O pod EMWDAT (spm_dependency) é compilado direto na pasta compartilhada
  # de produtos, e o modulemap dele cai em
  #   $PODS_CONFIGURATION_BUILD_DIR/EMWDAT.modulemap
  # mas o CocoaPods referencia a dependência deste módulo em
  #   $PODS_CONFIGURATION_BUILD_DIR/EMWDAT/EMWDAT.modulemap
  # Sem esta cópia, a compilação Swift falha com
  # "module map file ... EMWDAT/EMWDAT.modulemap not found".
  s.script_phases = [
    {
      :name => 'Copy EMWDAT modulemap to expected location',
      :execution_position => :before_compile,
      :script => <<~'SCRIPT'
        if [ -f "${PODS_CONFIGURATION_BUILD_DIR}/EMWDAT.modulemap" ]; then
          mkdir -p "${PODS_CONFIGURATION_BUILD_DIR}/EMWDAT"
          cp -f "${PODS_CONFIGURATION_BUILD_DIR}/EMWDAT.modulemap" "${PODS_CONFIGURATION_BUILD_DIR}/EMWDAT/EMWDAT.modulemap"
          cp -f "${PODS_CONFIGURATION_BUILD_DIR}/EMWDAT-umbrella.h" "${PODS_CONFIGURATION_BUILD_DIR}/EMWDAT/EMWDAT-umbrella.h" || true
        fi
      SCRIPT
    }
  ]

  s.source_files = '**/*.swift'
end
