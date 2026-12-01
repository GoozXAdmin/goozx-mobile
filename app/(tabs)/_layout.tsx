import { Pressable, View } from "react-native";
import { Redirect, Tabs, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AText, type IconName } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { tap } from "@/lib/haptics";

const TABS: Record<string, { icon: IconName; iconOn: IconName; label: TKey }> = {
  home: { icon: "home-outline", iconOn: "home", label: "home" },
  rates: { icon: "trending-up-outline", iconOn: "trending-up", label: "rates" },
  send: { icon: "paper-plane-outline", iconOn: "paper-plane", label: "send" },
  activity: { icon: "time-outline", iconOn: "time", label: "appActivity" },
  profile: { icon: "person-outline", iconOn: "person", label: "appProfile" },
};

function TabBar({ state }: { state: { index: number; routes: { key: string; name: string }[] } }) {
  const { c } = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: c.tab,
        borderTopWidth: 1,
        borderTopColor: c.line,
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 8,
      }}
    >
      {state.routes.map((route, index) => {
        const cfg = TABS[route.name];
        if (!cfg) return null;
        const focused = state.index === index;
        const isSend = route.name === "send";
        const color = focused ? c.ink : c.faint;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={t(cfg.label)}
            onPress={() => {
              tap();
              if (isSend) return router.push("/send");
              router.navigate(`/${route.name}` as any);
            }}
            style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 4, minHeight: 50 }}
          >
            <View
              style={{
                width: isSend ? 52 : 30,
                height: 32,
                borderRadius: 11,
                backgroundColor: isSend ? c.purple : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name={focused || isSend ? cfg.iconOn : cfg.icon} size={isSend ? 19 : 22} color={isSend ? "#FFFFFF" : color} />
            </View>
            <AText variant="caption" weight="semibold" color={isSend ? c.ink : color} style={{ fontSize: 11 }}>
              {t(cfg.label)}
            </AText>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Redirect href="/welcome" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(p: any) => <TabBar state={p.state} />}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="rates" />
      <Tabs.Screen name="send" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
