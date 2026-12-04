import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Button, Card, Checkbox, DetailRow, Gap, Header, Screen } from "@/components/ui";
import { KycProgress } from "@/components/kyc-ui";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { useKyc } from "@/lib/kyc";
import { COUNTRIES, US_STATES } from "@/lib/web/onboarding-data";
import { success, tap, warn } from "@/lib/haptics";
import { useOnMount } from "@/lib/hooks";

const country = (code: string) => COUNTRIES.find((x) => x.code === code)?.name ?? code;
const state = (code: string) => US_STATES.find((x) => x.code === code)?.name ?? code;

export default function VerifyReview() {
  const { c } = useTheme();
  const { t } = useT();
  const { user, setUser } = useAuth();
  const k = useKyc();
  const [checking, setChecking] = useState(true);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const f = k.kycForm;
  const a = k.addressForm;

  const check = async () => {
    setChecking(true);
    await k.runPrecheck();
    setChecking(false);
  };
  useOnMount(() => {
    k.runPrecheck().finally(() => setChecking(false));
  });

  const submit = async () => {
    if (!consent || !k.precheck?.ok) return;
    setBusy(true);
    const r = await k.submitForReview();
    setBusy(false);
    if (!r.ok) return warn();
    success();
    if (user) setUser({ ...(user as any), kycStatus: "pending" });
    router.replace("/verify");
  };

  const idLabel = f.passport_number ? t("appKycPassport") : t("appKycIdNumber");
  const idValue = f.passport_number || f.national_id;
  const masked = idValue ? `••••${idValue.slice(-4)}` : "";
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(f.date_of_birth)
    ? new Date(`${f.date_of_birth}T12:00:00`).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
    : "";

  const sections: { title: TKey; route: string; rows: [string, string][] }[] = [
    {
      title: "appKycStepAbout",
      route: "/verify/about",
      rows: [
        [t("appKycFullName"), [f.first_name, f.middle_name, f.last_name].filter(Boolean).join(" ")],
        [t("appKycDob"), dob],
        [idLabel, masked],
        ...(f.ssn ? ([[t("appKycSsn"), `•••-••-${f.ssn.replace(/\D/g, "").slice(-4)}`]] as [string, string][]) : []),
        [t("appKycOccupation"), f.occupation],
      ],
    },
    {
      title: "appKycStepAddress",
      route: "/verify/address",
      rows: [
        [
          t("appKycStepAddress"),
          [a.line1, a.line2, a.city, a.country === "US" ? state(a.state) : a.state, a.postal_code, country(a.country)]
            .filter(Boolean)
            .join(", "),
        ],
      ],
    },
    {
      title: "appKycStepId",
      route: "/verify/id",
      rows: [[t("appKycPhotos"), t("appKycPhotoCount", { n: k.documents.length })]],
    },
  ];

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={
        <Button
          title={t("appKycSubmit")}
          icon="shield-checkmark-outline"
          loading={busy}
          disabled={!consent || !k.precheck?.ok || checking}
          onPress={submit}
        />
      }
    >
      <Header title={t("appKycTitle")} />
      <KycProgress step={4} />
      <AText variant="title">{t("appKycReviewHeading")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 6 }}>
        {t("appKycReviewIntro")}
      </AText>
      <Gap h={16} />
      {sections.map((s) => (
        <Card key={s.title} style={{ marginBottom: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <AText variant="smallStrong" color={c.purple}>
              {t(s.title)}
            </AText>
            <Pressable accessibilityRole="button" onPress={() => (tap(), router.push(s.route as any))} hitSlop={10}>
              <AText variant="smallStrong" color={c.purple}>
                {t("appEdit")}
              </AText>
            </Pressable>
          </View>
          {s.rows.map(([label, value]) => (
            <DetailRow key={label} label={label} value={value || t("appKycNotGiven")} />
          ))}
        </Card>
      ))}

      {/* The same pre check the website runs before its Submit step. */}
      {checking ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 14, backgroundColor: c.chip }}>
          <ActivityIndicator color={c.purple} />
          <AText variant="smallStrong" color={c.purple}>
            {t("appKycChecking")}
          </AText>
        </View>
      ) : k.precheck?.ok ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            padding: 14,
            borderRadius: 14,
            backgroundColor: c.pinkSoft,
            borderWidth: 1,
            borderColor: c.pinkLine,
          }}
        >
          <Ionicons name="checkmark-circle" size={20} color={c.pink} />
          <AText variant="smallStrong" style={{ flex: 1 }}>
            {t("appKycChecksPassed")}
          </AText>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Banner tone="danger" icon="alert-circle-outline" text={t("appKycChecksFailed")} />
          {(k.precheck?.errors ?? []).map((e) => (
            <View key={e} style={{ flexDirection: "row", gap: 8, paddingHorizontal: 4 }}>
              <AText variant="small" color={c.danger}>
                •
              </AText>
              <AText variant="small" color={c.sub} style={{ flex: 1 }}>
                {e}
              </AText>
            </View>
          ))}
          <Button title={t("appKycCheckAgain")} variant="secondary" icon="refresh" onPress={check} />
        </View>
      )}

      <Gap h={16} />
      <Checkbox checked={consent} onToggle={() => (tap(), setConsent((v) => !v))} label={t("appKycConsent")} />
    </Screen>
  );
}
