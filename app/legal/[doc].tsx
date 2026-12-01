import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { AText, Gap, Header, Screen } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { AML, PRIVACY, TERMS_KEYS } from "@/lib/legal";

export default function Legal() {
  const { c } = useTheme();
  const { t } = useT();
  const { doc } = useLocalSearchParams<{ doc: string }>();

  const title = doc === "privacy" ? t("privacyPolicy") : doc === "aml" ? t("appAmlPolicy") : t("termsOfService");
  const sections =
    doc === "privacy"
      ? PRIVACY.map((s) => ({ title: s.title, body: s.paras, items: [] as string[] }))
      : doc === "aml"
        ? AML.map((s) => ({ title: s.title, body: s.paras, items: [] as string[] }))
        : TERMS_KEYS.map((s) => ({
            title: t(s.title as TKey),
            body: s.body.map((k) => t(k as TKey)),
            items: (s.items ?? []).map((k) => t(k as TKey)),
          }));

  return (
    <Screen edges={["top", "bottom"]}>
      <Header title={title} />
      <Gap h={8} />
      <AText variant="title">{title}</AText>
      {doc !== "privacy" && doc !== "aml" ? (
        <AText variant="caption" color={c.muted} style={{ marginTop: 4 }}>
          {t("termsLastUpdated")}
        </AText>
      ) : null}
      <Gap h={12} />
      {sections.map((s, i) => (
        <View key={i} style={{ paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.lineSoft }}>
          <AText variant="h2">{s.title}</AText>
          <Gap h={6} />
          {s.body.map((p, j) => (
            <AText key={j} variant="body" color={c.sub} style={{ marginTop: 6 }}>
              {p}
            </AText>
          ))}
          {s.items.map((p, j) => (
            <View key={`i${j}`} style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
              <AText variant="body" color={c.pinkText}>
                •
              </AText>
              <AText variant="body" color={c.sub} style={{ flex: 1 }}>
                {p}
              </AText>
            </View>
          ))}
        </View>
      ))}
    </Screen>
  );
}
