import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AText, Button, Logo } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { useOnMount } from "@/lib/hooks";

/** Shown over the app when Face ID / fingerprint unlock is on and the app is reopened. */
export function LockScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const { unlock, logout, biometric, user } = useAuth();

  // Ask for Face ID or fingerprint as soon as the lock screen appears.
  useOnMount(() => {
    unlock();
  });

  const first = (user as any)?.firstName || user?.name?.split(" ")[0] || "";

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
      <SafeAreaView style={{ flex: 1, padding: 24 }}>
        <Logo height={30} />
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", gap: 14 }}>
          <View
            style={{
              width: 84,
              height: 84,
              borderRadius: 24,
              backgroundColor: c.purpleSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name={biometric.label.includes("Face") ? "scan-outline" : "finger-print-outline"} size={42} color={c.purple} />
          </View>
          <AText variant="title" align="center">
            {first ? t("appWelcomeBackName", { name: first }) : t("appWelcomeBack")}
          </AText>
          <AText variant="body" color={c.sub} align="center">
            {t("appUnlockHint", { method: biometric.label })}
          </AText>
        </View>
        <Button title={t("appUnlockWith", { method: biometric.label })} icon="lock-open-outline" onPress={unlock} />
        <View style={{ height: 10 }} />
        <Button title={t("appUseAnotherAccount")} variant="ghost" onPress={logout} />
      </SafeAreaView>
    </View>
  );
}
