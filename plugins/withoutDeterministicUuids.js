// Remove a linha `deterministic_uuids` que o plugin do
// @chrisgocode/expo-meta-wearables-dat injeta no Podfile.
//
// Motivo (build de 2026-12-12, branch feat/wifi-alta-resolucao): com
// deterministic_uuids, o CocoaPods colapsa as referências dos arquivos
// gerados pelo codegen que têm o mesmo nome em pastas diferentes
// (Props.cpp, ComponentDescriptors.cpp etc. de cada biblioteca). Só a
// cópia do safeareacontext entrou no target ReactCodegen, as demais
// foram descartadas como "duplicate build file", e o link falhou com
// símbolos indefinidos (RNSScreenProps e outros do react-native-screens).
//
// ORDEM: este plugin precisa ficar ANTES do plugin dos óculos no
// app.json. Mods do mesmo tipo (withPodfile) executam na ordem inversa
// do registro, então o nosso roda depois e remove a linha já injetada.
const { withPodfile } = require("expo/config-plugins");

function withoutDeterministicUuids(config) {
  return withPodfile(config, (config) => {
    config.modResults.contents = config.modResults.contents
      .split("\n")
      .filter((line) => !line.includes(":deterministic_uuids"))
      .join("\n");
    return config;
  });
}

module.exports = withoutDeterministicUuids;
