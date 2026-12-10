import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { AText, Card, Gap, Header, Pill, Screen } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { shareText } from "@/lib/share";
import { IS_SAMPLE, getPromotions, type PromotionsData } from "@/lib/promotions";
import { success, tap } from "@/lib/haptics";

export default function Promotions() {
  const { c } = useTheme();
  const { t } = useT();
  const { user, session } = useAuth();
  const [data, setData] = useState<PromotionsData | null>(null);
  const [copied, setCopied] = useState<"" | "code" | "link">("");

  useEffect(() => {
    getPromotions(user?.email, session?.token).then(setData);
  }, [user?.email, session?.token]);

  const copy = async (what: "code" | "link", text: string) => {
    tap();
    await Clipboard.setStringAsync(text);
    success();
    setCopied(what);
    setTimeout(() => setCopied(""), 2200);
  };

  if (!data) {
    return (
      <Screen edges={["top", "bottom"]}>
        <Header title={t("appPromotions")} />
        <View style={{ paddingVertical: 60, alignItems: "center" }}>
          <ActivityIndicator color={c.purple} />
        </View>
      </Screen>
    );
  }

  const completed = data.referrals.filter((r) => r.status === "completed").length;
  const pending = data.referrals.filter((r) => r.status === "pending").length;
  const earned = completed * data.rewardPerReferral;

  return (
    <Screen edges={["top", "bottom"]}>
      <Header title={t("appPromotions")} right={IS_SAMPLE ? <Pill tone="neutral" text={t("appSample")} /> : undefined} />
      <AText variant="body" color={c.sub}>
        {t("appPromoSubtitle")}
      </AText>
      <Gap h={16} />

      {/* Stats */}
      <View style={{ flexDirection: "row", gap: 10 }}>
        {(
          [
            [`$${earned}`, t("appPromoEarned"), c.purple],
            [String(data.referrals.length), t("appPromoReferrals"), c.purple],
            [String(pending), t("appPromoPending"), c.pinkText],
          ] as [string, string, string][]
        ).map(([v, l, col]) => (
          <Card key={l} style={{ flex: 1, alignItems: "center", paddingVertical: 14 }}>
            <AText variant="title" color={col} style={{ fontSize: 24 }}>
              {v}
            </AText>
            <AText variant="label" color={c.muted} style={{ marginTop: 2 }}>
              {l.toUpperCase()}
            </AText>
          </Card>
        ))}
      </View>

      {/* Referral code */}
      <Gap h={14} />
      <View style={{ borderRadius: 22, backgroundColor: c.purple, padding: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              backgroundColor: "rgba(255,255,255,0.18)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="people-outline" size={22} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <AText variant="bodyStrong" color="#FFFFFF">
              {t("appPromoYourCode")}
            </AText>
            <AText variant="caption" color="rgba(255,255,255,0.82)">
              {t("appPromoShareEarn", { amount: data.rewardPerReferral })}
            </AText>
          </View>
        </View>
        <Gap h={14} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("appPromoCopyCode")}
          onPress={() => copy("code", data.referralCode)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "#FFFFFF",
            borderRadius: 14,
            paddingHorizontal: 16,
            minHeight: 54,
          }}
        >
          <AText variant="title" color={c.purple} style={{ fontSize: 20, letterSpacing: 2 }}>
            {data.referralCode}
          </AText>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name={copied === "code" ? "checkmark" : "copy-outline"} size={18} color={c.purple} />
            <AText variant="smallStrong" color={c.purple}>
              {copied === "code" ? t("appCopied") : t("appCopy")}
            </AText>
          </View>
        </Pressable>
        <Gap h={10} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => copy("link", data.referralLink)}
            style={{
              flex: 1,
              minHeight: 46,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.45)",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <Ionicons name={copied === "link" ? "checkmark" : "link-outline"} size={17} color="#FFFFFF" />
            <AText variant="smallStrong" color="#FFFFFF">
              {copied === "link" ? t("appCopied") : t("appPromoCopyLink")}
            </AText>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={async () => {
              tap();
              const r = await shareText(t("appPromoShareMessage", { code: data.referralCode, link: data.referralLink }));
              if (r === "copied") {
                setCopied("link");
                setTimeout(() => setCopied(""), 2200);
              }
            }}
            style={{
              flex: 1,
              minHeight: 46,
              borderRadius: 12,
              backgroundColor: "rgba(255,255,255,0.18)",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <Ionicons name="share-outline" size={17} color="#FFFFFF" />
            <AText variant="smallStrong" color="#FFFFFF">
              {t("appPromoInvite")}
            </AText>
          </Pressable>
        </View>
      </View>

      {/* Offers */}
      <Gap h={22} />
      <AText variant="h2">{t("appPromoActive")}</AText>
      <Gap h={10} />
      <View style={{ gap: 10 }}>
        {data.promotions.map((p) => (
          <Card key={p.id} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: p.kind === "active" ? c.pinkSoft : c.purpleSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name={p.icon} size={21} color={p.kind === "active" ? c.pink : c.purple} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <AText variant="bodyStrong">{p.title}</AText>
                <Pill tone={p.kind === "active" ? "pink" : "purple"} text={p.badge} />
              </View>
              <AText variant="small" color={c.sub} style={{ marginTop: 4 }}>
                {p.description}
              </AText>
              {p.expires ? (
                <AText variant="caption" color={c.muted} style={{ marginTop: 6 }}>
                  {t("appPromoExpires", {
                    date: new Date(`${p.expires}T12:00:00`).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }),
                  })}
                </AText>
              ) : null}
            </View>
          </Card>
        ))}
      </View>

      {/* Referral history */}
      <Gap h={22} />
      <AText variant="h2">{t("appPromoHistory")}</AText>
      <Gap h={10} />
      <Card style={{ paddingVertical: 4 }}>
        {data.referrals.length === 0 ? (
          <AText variant="small" color={c.muted} style={{ paddingVertical: 14 }}>
            {t("appPromoNoReferrals")}
          </AText>
        ) : (
          data.referrals.map((r, i) => (
            <View
              key={`${r.name}${r.date}`}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 12,
                borderBottomWidth: i < data.referrals.length - 1 ? 1 : 0,
                borderBottomColor: c.lineSoft,
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: c.purpleSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AText variant="smallStrong" color={c.purple}>
                  {r.name.slice(0, 1)}
                </AText>
              </View>
              <View style={{ flex: 1 }}>
                <AText variant="smallStrong">{r.name}</AText>
                <AText variant="caption" color={c.muted}>
                  {new Date(`${r.date}T12:00:00`).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                </AText>
              </View>
              <View style={{ alignItems: "flex-end", gap: 3 }}>
                <AText variant="smallStrong" color={r.status === "completed" ? c.purple : c.muted}>
                  {r.reward}
                </AText>
                <Pill
                  tone={r.status === "completed" ? "purple" : "neutral"}
                  text={r.status === "completed" ? t("appPromoCompleted") : t("appPromoPending")}
                />
              </View>
            </View>
          ))
        )}
      </Card>
      <Gap h={8} />
    </Screen>
  );
}
