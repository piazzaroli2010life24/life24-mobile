import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useCameraPermissions } from "expo-camera";

export default function HomeScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [status, setStatus] = useState("Permissão não verificada");
  const [loading, setLoading] = useState(false);

  function verificarPermissao() {
    if (!permission) {
      setStatus("Carregando o estado da permissão...");
      return;
    }

    setStatus(permission.status.toUpperCase());
  }

  async function solicitarPermissao() {
    try {
      setLoading(true);
      const resultado = await requestPermission();
      setStatus(resultado.status.toUpperCase());
    } catch (error) {
      console.error("Erro ao solicitar a permissão da câmera:", error);
      setStatus("Não foi possível solicitar a permissão.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Teste da câmera do iPhone</Text>
      <Text style={styles.status}>Permissão da câmera: {status}</Text>

      {loading ? (
        <ActivityIndicator size="large" />
      ) : (
        <>
          <TouchableOpacity
            style={styles.button}
            onPress={verificarPermissao}
          >
            <Text style={styles.buttonText}>Verificar permissão</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.button}
            onPress={solicitarPermissao}
          >
            <Text style={styles.buttonText}>Solicitar permissão da câmera</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
    backgroundColor: "#fff",
  },
  title: {
    marginBottom: 16,
    fontSize: 20,
    fontWeight: "bold",
  },
  status: {
    marginBottom: 20,
    fontSize: 16,
  },
  button: {
    marginBottom: 12,
    padding: 15,
    borderRadius: 8,
    backgroundColor: "#A996FF",
    alignItems: "center",
  },
  buttonText: {
    color: "#101010",
    fontWeight: "bold",
  },
});
