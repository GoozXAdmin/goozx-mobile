import { useState } from "react";
import { Alert, Platform, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Avatar, Button, Card, Gap, ListRow, Screen, Toggle } from "@/components/ui";
import { ChoiceSheet, LANGUAGES, LanguageSheet } from "@/components/language-sheet";
import { useTheme, type Appearance } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { pushEnabled, setPushEnabled } from "@/lib/push";

export default function Profile() {
  const { c, appearance, setAppearance } = useTheme();
  const { t, language } = useT();
  const { user, logout, biometric, biometricEnabled, setBiometricEnabled } = useAuth();
  const [langOpen, setLangOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  const [push, setPush] = useState(pushEnabled());

  const name = user?.name || [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "airX";
  const kyc = String(user?.kycStatus ?? "");
  const verified = kyc === "approved";
  const appearanceLabel = { system: t("appSystem"), light: t("appLight"), dark: t("appDark") }[appearance];

  const confirmLogout = () => {
    if (Platform.OS === "web") return logout();
    Alert.alert(t("appLogOut"), t("appLogOutConfirm"), [
      { text: t("appCancel"), style: "cancel" },
      { text: t("appLogOut"), style: "destructive", onPress: logout },
    ]);
  };

  return (
    <Screen>
      <Gap h={8} />
      <AText variant="title">{t("appProfile")}</AText>
      <Gap h={14} />
      <View style={{ backgroundColor: c.purple, borderRadius: 20, padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Avatar name={name} size={56} tone="white" />
        <View style={{ flex: 1 }}>
          <AText variant="h2" color="#FFFFFF" numberOfLines={1}>
            {name}
          </AText>
          <AText variant="small" color="rgba(255,255,255,0.85)" numberOfLines={1}>
            {user?.email}
          </AText>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              alignSelf: "flex-start",
              marginTop: 8,
              backgroundColor: verified ? "#FFF0FB" : "rgba(255,255,255,0.18)",
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 8,
            }}
          >
            <Ionicons name={verified ? "checkmark-circle" : "time-outline"} size={13} color={verified ? "#C9289F" : "#FFFFFF"} />
            <AText variant="caption" weight="bold" color={verified ? "#C9289F" : "#FFFFFF"} style={{ fontSize: 11 }}>
              {verified ? t("appIdentityVerified") : kyc === "pending" ? t("appIdentityPending") : t("appKycStatusTodo")}
            </AText>
          </View>
        </View>
      </View>

      <Gap h={22} />
      <AText variant="label" color={c.muted}>
        {t("appSectionApp")}
      </AText>
      <Gap h={8} />
      <Card style={{ paddingVertical: 2 }}>
        <ListRow
          icon="language-outline"
          title={t("appLanguage")}
          value={LANGUAGES.find((l) => l.value === language)?.native}
          onPress={() => setLangOpen(true)}
        />
        <ListRow icon="contrast-outline" title={t("appAppearance")} value={appearanceLabel} onPress={() => setLookOpen(true)} />
        <ListRow
          icon="notifications-outline"
          title={t("appPushNotifications")}
          right={
            <Toggle value={push} label={t("appPushNotifications")} onChange={async (v) => setPush((await setPushEnabled(v)) ? v : false)} />
          }
        />
        <ListRow icon="mail-unread-outline" title={t("notifications")} onPress={() => router.push("/notifications")} last />
      </Card>

      <Gap h={22} />
      <AText variant="label" color={c.muted}>
        {t("appSectionSecurity")}
      </AText>
      <Gap h={8} />
      <Card style={{ paddingVertical: 2 }}>
        {biometric.available ? (
          <ListRow
            icon={biometric.label.includes("Face") ? "scan-outline" : "finger-print-outline"}
            title={t("appUnlockWith", { method: biometric.label })}
            right={
              <Toggle
                value={biometricEnabled}
                label={t("appUnlockWith", { method: biometric.label })}
                onChange={(v) => setBiometricEnabled(v)}
              />
            }
          />
        ) : null}
        <ListRow
          icon="shield-checkmark-outline"
          title={t("appKycTitle")}
          value={verified ? t("appKycStatusVerified") : kyc === "pending" ? t("appKycStatusReview") : t("appKycStatusTodo")}
          onPress={() => router.push("/verify")}
        />
        <ListRow icon="key-outline" title={t("appChangePassword")} onPress={() => router.push("/settings/password")} />
        <ListRow icon="people-outline" title={t("appRecipients")} onPress={() => router.push("/recipients")} />
        <ListRow
          icon="gift-outline"
          title={t("appPromotions")}
          subtitle={t("appPromoRowSub")}
          onPress={() => router.push("/promotions")}
          last
        />
      </Card>

      <Gap h={22} />
      <AText variant="label" color={c.muted}>
        {t("appSectionHelp")}
      </AText>
      <Gap h={8} />
      <Card style={{ paddingVertical: 2 }}>
        <ListRow icon="help-buoy-outline" title={t("support")} onPress={() => router.push("/support")} />
        <ListRow icon="document-text-outline" title={t("termsOfService")} onPress={() => router.push("/legal/terms")} />
        <ListRow icon="shield-outline" title={t("privacyPolicy")} onPress={() => router.push("/legal/privacy")} last />
      </Card>

      <Gap h={22} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button title={t("appLogOut")} variant="secondary" icon="log-out-outline" onPress={confirmLogout} style={{ flex: 1 }} />
        <Button title={t("appDeleteAccount")} variant="danger" onPress={() => router.push("/settings/delete")} style={{ flex: 1 }} />
      </View>
      <Gap h={16} />
      <AText variant="caption" color={c.faint} align="center">
        airX · {t("appVersion")} 1.0.0
      </AText>

      <LanguageSheet visible={langOpen} onClose={() => setLangOpen(false)} />
      <ChoiceSheet<Appearance>
        visible={lookOpen}
        title={t("appAppearance")}
        value={appearance}
        onPick={setAppearance}
        onClose={() => setLookOpen(false)}
        options={[
          { value: "system", label: t("appSystem"), sub: t("appSystemHint") },
          { value: "light", label: t("appLight") },
          { value: "dark", label: t("appDark") },
        ]}
      />
    </Screen>
  );
}
