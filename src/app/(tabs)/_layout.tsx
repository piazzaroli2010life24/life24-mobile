import { Tabs } from "expo-router";

import { Life24Colors } from "@/constants/life24-theme";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Life24Colors.background,
          borderTopColor: "rgba(255, 255, 255, 0.08)",
          borderTopWidth: 1,
          height: 58,
          paddingBottom: 6,
          paddingTop: 6,
        },
        tabBarActiveTintColor: Life24Colors.violetSoft,
        tabBarInactiveTintColor: Life24Colors.textDim,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "600",
        },
      }}
    >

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
        name="chat"
        options={{ title: "Chat" }}
      />
      <Tabs.Screen
        name="amigos"
        options={{ title: "Amigos" }}
      />
      <Tabs.Screen
        name="reels"
        options={{ title: "Reels" }}
      />
      <Tabs.Screen
        name="stories"
        options={{ title: "Stories" }}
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
