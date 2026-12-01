import { ActivityIndicator, Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Button, Card, Gap, Header, Screen } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { useKyc } from "@/lib/kyc";
import { tap } from "@/lib/haptics";
import { DEMO_MODE } from "@/lib/platform/demo-mode";

const ROWS: { key: "email" | "identity" | "address" | "documents"; route: string; icon: any; title: TKey; sub: TKey }[] = [
  { key: "email", route: "/verify/email", icon: "mail-outline", title: "appKycStepEmail", sub: "appKycEmailSub" },
  { key: "identity", route: "/verify/about", icon: "person-outline", title: "appKycStepAbout", sub: "appKycAboutSub" },
  { key: "address", route: "/verify/address", icon: "home-outline", title: "appKycStepAddress", sub: "appKycAddressSub" },
  { key: "documents", route: "/verify/id", icon: "card-outline", title: "appKycStepId", sub: "appKycIdSub" },
];

/** Verification hub: where the person is, and one button to carry on. */
export default function VerifyHub() {
  const { c } = useTheme();
  const { t } = useT();
  const k = useKyc();

  if (k.loading) {
    return (
      <Screen edges={["top", "bottom"]}>
        <Header title={t("appKycTitle")} />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10 }}>
          <ActivityIndicator color={c.purple} />
          <AText variant="small" color={c.muted}>
            {t("appKycLoading")}
          </AText>
        </View>
      </Screen>
    );
  }

  if (k.approved || k.submission) return <StatusView />;

  const count = [k.done.email, k.done.identity, k.done.address, k.done.documents].filter(Boolean).length;
  const routeFor = {
    email: "/verify/email",
    identity: "/verify/about",
    address: "/verify/address",
    documents: "/verify/id",
    review: "/verify/review",
  }[k.nextStep];
  // A step opens once the ones before it are done, same as the website.
  const unlocked = (i: number) => ROWS.slice(0, i).every((r) => k.done[r.key]);

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={
        <Button
          title={count === 0 ? t("appKycStart") : count === 4 ? t("appKycReviewSubmit") : t("appContinue")}
          iconRight="arrow-forward"
          onPress={() => router.push(routeFor as any)}
        />
      }
    >
      <Header title={t("appKycTitle")} />
      <View style={{ alignItems: "center", paddingVertical: 8 }}>
        <View
          style={{ width: 76, height: 76, borderRadius: 24, backgroundColor: c.purpleSoft, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name="shield-checkmark" size={38} color={c.purple} />
        </View>
        <Gap h={14} />
        <AText variant="title" align="center">
          {t("appKycHeadline")}
        </AText>
        <AText variant="body" color={c.sub} align="center" style={{ marginTop: 6, maxWidth: 320 }}>
          {t("appKycIntro")}
        </AText>
      </View>
      <Gap h={18} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 }}>
        <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.routeBase, overflow: "hidden" }}>
          <View style={{ width: `${(count / 4) * 100}%`, height: 6, backgroundColor: c.purple, borderRadius: 3 }} />
        </View>
        <AText variant="caption" weight="bold" color={c.purple}>
          {t("appKycCount", { done: count, total: 4 })}
        </AText>
      </View>
      <Card style={{ paddingVertical: 4 }}>
        {ROWS.map((r, i) => {
          const done = k.done[r.key];
          const open = unlocked(i);
          return (
            <Pressable
              key={r.key}
              disabled={!open}
              accessibilityRole="button"
              accessibilityState={{ disabled: !open }}
              onPress={() => {
                tap();
                router.push(r.route as any);
              }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 66,
                borderBottomWidth: i < ROWS.length - 1 ? 1 : 0,
                borderBottomColor: c.lineSoft,
                opacity: open ? 1 : 0.5,
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  backgroundColor: done ? c.pink : c.purpleSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name={done ? "checkmark" : r.icon} size={19} color={done ? "#FFFFFF" : c.purple} />
              </View>
              <View style={{ flex: 1 }}>
                <AText variant="bodyStrong">{t(r.title)}</AText>
                <AText variant="caption" color={done ? c.pinkText : c.muted}>
                  {done ? t("appKycDone") : t(r.sub)}
                </AText>
              </View>
              {open ? (
                <Ionicons name={done ? "create-outline" : "chevron-forward"} size={18} color={c.muted} />
              ) : (
                <Ionicons name="lock-closed-outline" size={16} color={c.faint} />
              )}
            </Pressable>
          );
        })}
      </Card>
      <Gap h={14} />
      <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start", paddingHorizontal: 4 }}>
        <Ionicons name="lock-closed" size={14} color={c.muted} style={{ marginTop: 2 }} />
        <AText variant="caption" color={c.muted} style={{ flex: 1 }}>
          {t("appKycPrivacy")}
        </AText>
      </View>
    </Screen>
  );
}

function StatusView() {
  const { c } = useTheme();
  const { t } = useT();
  const k = useKyc();
  const approved = k.approved;
  const when = k.submission?.submitted_at
    ? new Date(k.submission.submitted_at).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
    : "";
  return (
    <Screen edges={["top", "bottom"]} footer={<Button title={t("appBackHome")} onPress={() => router.replace("/home")} />}>
      <Header title={t("appKycTitle")} onBack={() => router.replace("/home")} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 30 }}>
        <View
          style={{
            width: 92,
            height: 92,
            borderRadius: 46,
            backgroundColor: approved ? c.pinkSoft : c.purpleSoft,
            borderWidth: 1.5,
            borderColor: approved ? c.pinkLine : c.routeBase,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={approved ? "shield-checkmark" : "hourglass-outline"} size={42} color={approved ? c.pink : c.purple} />
        </View>
        <Gap h={18} />
        <AText variant="title" align="center" color={approved ? c.ink : c.purple}>
          {approved ? t("appKycApprovedTitle") : t("appKycReviewTitle")}
        </AText>
        <AText variant="body" color={c.sub} align="center" style={{ marginTop: 8, maxWidth: 320 }}>
          {approved ? t("appKycApprovedBody") : t("appKycReviewBody")}
        </AText>
        {DEMO_MODE && !approved ? (
          <AText variant="caption" color={c.pinkText} align="center" style={{ marginTop: 10 }}>
            {t("appDemoApproval")}
          </AText>
        ) : null}
        {!approved && (when || k.submission?.reference) ? (
          <>
            <Gap h={20} />
            <Card style={{ alignSelf: "stretch" }}>
              {when ? (
                <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 }}>
                  <AText variant="small" color={c.muted}>
                    {t("appKycSubmittedOn")}
                  </AText>
                  <AText variant="smallStrong">{when}</AText>
                </View>
              ) : null}
              {k.submission?.reference ? (
                <View style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 }}>
                  <AText variant="small" color={c.muted}>
                    {t("appReference")}
                  </AText>
                  <AText variant="smallStrong">{k.submission.reference.slice(0, 8).toUpperCase()}</AText>
                </View>
              ) : null}
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}
