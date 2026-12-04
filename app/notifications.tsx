import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Card, Gap, Header, Screen, type IconName } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { apiClient, type NotificationItem } from "@/lib/web/api-client";
import { tap } from "@/lib/haptics";

const ICON: Record<string, IconName> = {
  transaction: "paper-plane-outline",
  kyc: "shield-checkmark-outline",
  security: "lock-closed-outline",
  system: "information-circle-outline",
};

export default function Notifications() {
  const { c } = useTheme();
  const { t } = useT();
  const { session } = useAuth();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const r = await apiClient.notifications.list({ limit: 50 }, session?.token);
    setItems(r.items);
  }, [session?.token]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const markAll = async () => {
    tap();
    await apiClient.notifications.markAllRead(session?.token);
    setItems((list) => (list ?? []).map((n) => ({ ...n, read: true })));
  };

  const open = async (n: NotificationItem) => {
    if (n.read) return;
    tap();
    await apiClient.notifications.markRead(n.id, session?.token);
    setItems((list) => (list ?? []).map((x) => (x.id === n.id ? { ...x, read: true } : x)));
  };

  const unread = (items ?? []).some((n) => !n.read);

  return (
    <Screen
      edges={["top", "bottom"]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={c.purple}
        />
      }
    >
      <Header
        title={t("notifications")}
        right={
          unread ? (
            <Pressable accessibilityRole="button" onPress={markAll} hitSlop={8}>
              <AText variant="smallStrong" color={c.purple}>
                {t("appMarkAllRead")}
              </AText>
            </Pressable>
          ) : undefined
        }
      />
      <Gap h={8} />
      {items === null ? (
        <ActivityIndicator color={c.purple} style={{ marginTop: 30 }} />
      ) : items.length === 0 ? (
        <Card style={{ alignItems: "center", paddingVertical: 32, gap: 10 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: c.purpleSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="notifications-outline" size={26} color={c.purple} />
          </View>
          <AText variant="bodyStrong">{t("appNoNotifications")}</AText>
          <AText variant="small" color={c.muted} align="center">
            {t("appNoNotificationsHint")}
          </AText>
        </Card>
      ) : (
        items.map((n, i) => (
          <Pressable
            key={n.id}
            accessibilityRole="button"
            onPress={() => open(n)}
            style={{
              flexDirection: "row",
              gap: 12,
              paddingVertical: 14,
              borderBottomWidth: i === items.length - 1 ? 0 : 1,
              borderBottomColor: c.lineSoft,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: n.read ? c.chip : c.pinkSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name={ICON[n.type] ?? "notifications-outline"} size={19} color={n.read ? c.muted : c.pinkText} />
            </View>
            <View style={{ flex: 1 }}>
              <AText variant="bodyStrong" style={{ fontSize: 15 }}>
                {n.title}
              </AText>
              <AText variant="small" color={c.sub}>
                {n.body}
              </AText>
              <AText variant="caption" color={c.faint} style={{ marginTop: 4 }}>
                {new Date(n.createdAt).toLocaleString()}
              </AText>
            </View>
            {!n.read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.pink, marginTop: 6 }} /> : null}
          </Pressable>
        ))
      )}
    </Screen>
  );
}
