import { Tabs } from "expo-router";

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="chat"
        options={{ title: "Chat" }}
      />
      <Tabs.Screen
        name="index"
        options={{ title: "Feed" }}
      />
      <Tabs.Screen
        name="amigos"
        options={{ title: "Amigos" }}
      />
      <Tabs.Screen
        name="postar"
        options={{ title: "Postar" }}
      />
      <Tabs.Screen
        name="reels"
        options={{ title: "Reels" }}
      />
      <Tabs.Screen
        name="explore"
        options={{ title: "Explorar" }}
      />
      <Tabs.Screen
        name="stories"
        options={{ title: "Stories" }}
      />
    </Tabs>
  );
}
