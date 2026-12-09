import { Tabs } from "expo-router";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="index"
        options={{ title: "Feed" }}
      />
      <Tabs.Screen
        name="life24h"
        options={{ title: "Life24h" }}
      />
      <Tabs.Screen
        name="postar"
        options={{ title: "Postar" }}
      />
      <Tabs.Screen
        name="perfil"
        options={{ title: "Perfil" }}
      />
      <Tabs.Screen
        name="explore"
        options={{ title: "Explorar" }}
      />
      <Tabs.Screen
        name="comunidades"
        options={{ title: "Comunidades" }}
      />
      <Tabs.Screen
        name="jogos"
        options={{ title: "Jogos" }}
      />
      <Tabs.Screen
        name="notificacoes"
        options={{ title: "Avisos" }}
      />
      <Tabs.Screen
        name="mais"
        options={{ title: "Mais" }}
      />
    </Tabs>
  );
}
