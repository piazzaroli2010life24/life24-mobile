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
  s.platforms      = { :ios => '17.0' }
  s.swift_version  = '5.9'
  s.source         = { :git => 'https://github.com/piazzaroli2010life24/life24-mobile' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # O app já usa @livekit/react-native-webrtc 150.2.0; esta dependência
  # garante a mesma versão do WebRTC (LiveKitWebRTC) neste módulo.
  s.dependency 'livekit-react-native-webrtc'

  # Meta Wearables DAT SDK via Swift Package Manager, travado em 0.6.x
  # (mesmo padrão do podspec do expo-meta-wearables-dat).
  spm_dependency(s,
    url: 'https://github.com/facebook/meta-wearables-dat-ios',
    requirement: { kind: 'upToNextMinorVersion', minimumVersion: '0.6.0' },
    products: ['MWDATCore', 'MWDATCamera']
  )

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = '**/*.swift'
end
