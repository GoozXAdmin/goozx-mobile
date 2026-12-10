import { useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Avatar, Button, Logo, Pill, money, shadow } from "@/components/ui";
import { WorldRoute, useFlight } from "@/components/world-route";
import { LanguageSheet } from "@/components/language-sheet";
import { DEMO_MODE } from "@/lib/platform/demo-mode";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";

const LANG_LABEL = { en: "English", am: "አማርኛ", om: "Oromiffa" } as const;

export default function Welcome() {
  const { c } = useTheme();
  const { t, language } = useT();
  const { width, height } = useWindowDimensions();
  const { p, landed, pulse } = useFlight();
  const [langOpen, setLangOpen] = useState(false);
  const mapW = Math.min(width, 480) * (height < 720 ? 0.88 : 1);
  const amount = 33602.24 * p;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
        <View style={{ paddingHorizontal: 22, paddingTop: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Logo height={30} />
            {DEMO_MODE ? <Pill tone="pink" text={t("appDemoMode")} /> : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("appChangeLanguage")}
            onPress={() => setLangOpen(true)}
            style={{
              height: 40,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: c.line,
              backgroundColor: c.card,
              paddingHorizontal: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Ionicons name="globe-outline" size={16} color={c.purple} />
            <AText variant="smallStrong">{LANG_LABEL[language]}</AText>
          </Pressable>
        </View>

        <View style={{ alignItems: "center", marginTop: 12 }}>
          <View style={{ width: mapW }}>
            <WorldRoute p={p} landed={landed} pulse={pulse} width={mapW} />
            <View style={[pinStyle(c), { left: "16%", top: "34%" }]}>
              <AText variant="caption" color={c.muted}>
                {t("appFrom")}{" "}
                <AText variant="caption" weight="semibold">
                  {t("appUnitedStates")}
                </AText>
              </AText>
            </View>
            <View style={[pinStyle(c), { right: "4%", top: "55%" }]}>
              <AText variant="caption" color={c.muted}>
                {t("appTo")}{" "}
                <AText variant="caption" weight="semibold">
                  {t("appEthiopia")}
                </AText>
              </AText>
            </View>
            <View
              style={{
                position: "absolute",
                left: "6%",
                right: "6%",
                bottom: 0,
                backgroundColor: c.card,
                borderWidth: 1,
                borderColor: c.line,
                borderRadius: 18,
                padding: 14,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                ...shadow(c, 18),
              }}
            >
              <Avatar name="Tigist Alemu" />
              <View style={{ flex: 1 }}>
                <AText variant="caption" color={c.muted}>
                  {t("appTigistReceives")}
                </AText>
                <AText variant="h2" style={{ fontSize: 21 }}>
                  {money(amount)}{" "}
                  <AText variant="smallStrong" color={c.muted}>
                    ETB
                  </AText>
                </AText>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  height: 28,
                  paddingHorizontal: 10,
                  borderRadius: 14,
                  backgroundColor: landed ? c.pinkSoft : c.purpleSoft,
                }}
              >
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: landed ? c.pinkText : c.purple }} />
                <AText variant="caption" weight="bold" color={landed ? c.pinkText : c.mode === "dark" ? c.purpleDeep : c.purple}>
                  {landed ? t("appReceived") : t("appSending")}
                </AText>
              </View>
            </View>
          </View>
        </View>

        <View style={{ flex: 1, paddingHorizontal: 22, paddingTop: 28, paddingBottom: 16 }}>
          <AText variant="display">{t("appWelcomeTitle")}</AText>
          <AText variant="body" color={c.sub} style={{ marginTop: 12 }}>
            {t("appWelcomeBody")}
          </AText>
          <View style={{ flex: 1, minHeight: 24 }} />
          <Button title={t("appGetStarted")} iconRight="arrow-forward" onPress={() => router.push("/(auth)/signup")} />
          <View style={{ height: 10 }} />
          <Button title={t("appHaveAccount")} variant="secondary" onPress={() => router.push("/(auth)/login")} />
        </View>
      </ScrollView>
      <LanguageSheet visible={langOpen} onClose={() => setLangOpen(false)} />
    </SafeAreaView>
  );
}

const pinStyle = (c: any) => ({
  position: "absolute" as const,
  backgroundColor: c.card,
  borderWidth: 1,
  borderColor: c.line,
  borderRadius: 10,
  paddingHorizontal: 10,
  paddingVertical: 5,
});
