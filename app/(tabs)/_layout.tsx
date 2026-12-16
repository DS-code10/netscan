import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HapticTab } from "@/components/haptic-tab";
import { useColors } from "@/hooks/use-colors";

export default function TabLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottomPadding = Platform.OS === "web" ? 12 : Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.tint,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          paddingTop: 8,
          paddingBottom: bottomPadding,
          height: 56 + bottomPadding,
          backgroundColor: "#101418",
          borderTopColor: "#2A3632",
          borderTopWidth: 0.5,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Scanner",
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons size={24} name="radar" color={String(color ?? "#35D07F")} />
          ),
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          title: "Outils",
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons size={24} name="toolbox-outline" color={String(color ?? "#35D07F")} />
          ),
        }}
      />
    </Tabs>
  );
}
