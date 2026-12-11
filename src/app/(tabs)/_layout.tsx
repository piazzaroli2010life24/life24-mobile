import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { Life24Colors } from "@/constants/life24-theme";

/**
 * Navegação principal: 5 abas embaixo, como nos apps profissionais.
 * Feed, Life24h, Comunidades, Postar e Reels.
 *
 * As outras telas (Perfil, Explorar, Jogos, Chat, Amigos, Stories,
 * Avisos e Mais) continuam existindo, mas fora da barra: são acessadas
 * pelo menu ☰ no topo do Feed, que abre a tela Mais.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Life24Colors.background,
          borderTopColor: "rgba(255, 255, 255, 0.08)",
          borderTopWidth: 1,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: Life24Colors.violetSoft,
        tabBarInactiveTintColor: Life24Colors.textDim,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Feed",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "home" : "home-outline"}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="life24h"
        options={{
          title: "Life24h",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "radio" : "radio-outline"}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="comunidades"
        options={{
          title: "Comunidades",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "people" : "people-outline"}
              size={24}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="postar"
        options={{
          title: "Postar",
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name="add-circle"
              size={32}
              color={
                focused ? Life24Colors.violetSoft : Life24Colors.violet
              }
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reels"
        options={{
          title: "Reels",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "play-circle" : "play-circle-outline"}
              size={24}
              color={color}
            />
          ),
        }}
      />

      {/* Fora da barra: acessadas pelo menu Mais (☰ no topo do Feed). */}
      <Tabs.Screen name="perfil" options={{ href: null, title: "Perfil" }} />
      <Tabs.Screen name="explore" options={{ href: null, title: "Explorar" }} />
      <Tabs.Screen name="jogos" options={{ href: null, title: "Jogos" }} />
      <Tabs.Screen name="chat" options={{ href: null, title: "Chat" }} />
      <Tabs.Screen name="amigos" options={{ href: null, title: "Amigos" }} />
      <Tabs.Screen name="stories" options={{ href: null, title: "Stories" }} />
      <Tabs.Screen
        name="notificacoes"
        options={{ href: null, title: "Avisos" }}
      />
      <Tabs.Screen name="mais" options={{ href: null, title: "Mais" }} />
    </Tabs>
  );
}
