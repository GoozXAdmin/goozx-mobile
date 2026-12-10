import { useCallback, useState } from "react";
import { Pressable, RefreshControl, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { AText, Avatar, Banner, Button, Card, Gap, IconButton, Logo, Screen, money, shadow, type IconName } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { getTransactions, refreshTransactions, useRates, type Tx } from "@/lib/data";
import { apiClient } from "@/lib/web/api-client";
import { TxRow } from "@/components/tx-row";
import { fetchLiveKyc, isCachedApproved, withKycStatus } from "@/lib/kyc-status";

const ACTIONS: { icon: IconName; label: TKey; to: string }[] = [
  { icon: "receipt-outline", label: "appPayBills", to: "/send/bills" },
  { icon: "people-outline", label: "appRecipients", to: "/recipients" },
  { icon: "trending-up-outline", label: "rates", to: "/(tabs)/rates" },
  { icon: "time-outline", label: "appActivity", to: "/(tabs)/activity" },
];

export default function Home() {
  const { c } = useTheme();
  const { t } = useT();
  const { user, session, setUser } = useAuth();
  const rates = useRates();
  const [txs, setTxs] = useState<Tx[]>(() => getTransactions());
  const [unread, setUnread] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Pick up a KYC decision made while the app was closed (only asked while not approved).
  const syncKyc = useCallback(async () => {
    if (isCachedApproved(user)) return;
    const r = await fetchLiveKyc(session?.token);
    if (r && user && r.kycStatus && r.kycStatus !== String(user.kycStatus ?? "").toLowerCase()) {
      setUser(withKycStatus(user, r.approved ? "approved" : r.kycStatus));
    }
  }, [user, session?.token, setUser]);

  useFocusEffect(
    useCallback(() => {
      syncKyc();
      setTxs(getTransactions());
      refreshTransactions().then(({ txs: latest }) => setTxs(latest));
      apiClient.notifications
        .list({ limit: 20 }, session?.token)
        .then((r) => setUnread(r.unreadCount > 0))
        .catch(() => {});
    }, [session?.token, syncKyc])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    const [, , history] = await Promise.all([rates.reload(), syncKyc(), refreshTransactions()]);
    setTxs(history.txs);
    setRefreshing(false);
  };

  const first = user?.firstName || user?.name?.split(" ")[0] || "";
  const kyc = String(user?.kycStatus ?? "");
  const brand = c.mode === "dark" ? c.purpleDeep : c.purple;

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.purple} />}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 6 }}>
        <Logo height={26} />
        <View style={{ flex: 1 }} />
        <IconButton icon="notifications-outline" label={t("notifications")} badge={unread} onPress={() => router.push("/notifications")} />
        <Pressable accessibilityRole="button" accessibilityLabel={t("appProfile")} onPress={() => router.push("/(tabs)/profile")}>
          <Avatar name={user?.name || first || "airX"} size={44} />
        </Pressable>
      </View>

      <Gap h={18} />
      <AText variant="smallStrong" color={c.muted}>
        {first ? t("appGreeting", { name: first }) : t("appGreetingNoName")}
      </AText>
      <AText variant="title" style={{ marginTop: 2 }}>
        {t("appWhoToday")}
      </AText>

      {!isCachedApproved(user) ? (
        <>
          <Gap h={14} />
          <Pressable accessibilityRole="button" onPress={() => router.push("/verify")}>
            <Banner
              tone={kyc === "pending" ? "purple" : "pink"}
              icon={kyc === "pending" ? "hourglass-outline" : "shield-checkmark-outline"}
              text={
                kyc === "pending"
                  ? t("appKycBannerPending")
                  : kyc === "rejected" || kyc === "sent_back" || kyc === "info_requested"
                    ? t("appKycBannerFix")
                    : t("appKycBanner")
              }
            />
          </Pressable>
        </>
      ) : null}

      <Gap h={16} />
      <View style={{ backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 20, padding: 18, ...shadow(c, 14) }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <AText variant="label" color={c.muted} numberOfLines={1}>
            {t("appTodaysRate")}
          </AText>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: rates.live ? c.pinkText : c.faint }} />
            <AText variant="caption" weight="bold" color={rates.live ? c.pinkText : c.muted} style={{ fontSize: 11 }}>
              {rates.live ? t("appLive") : t("appReferenceRate")}
            </AText>
          </View>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", marginLeft: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.purple }} />
            <Svg viewBox="0 0 100 20" preserveAspectRatio="none" style={{ flex: 1, height: 18 }}>
              <Path
                d="M0 16 Q 50 -8 100 10"
                fill="none"
                stroke={c.routeBase}
                strokeWidth={2}
                strokeDasharray="2 5"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </Svg>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c.pink }} />
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <AText variant="bodyStrong" color={c.muted}>
            $1 =
          </AText>
          <AText variant="money">{rates.loading ? "—" : money(rates.usdToEtb, 4)}</AText>
          <AText variant="bodyStrong" color={c.pinkText}>
            ETB
          </AText>
        </View>
        <View
          style={{
            flexDirection: "row",
            marginTop: 14,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: c.lineSoft,
            alignItems: "center",
          }}
        >
          <View style={{ flex: 1 }}>
            <AText variant="caption" color={c.muted}>
              {t("dashboardCashBuying")}
            </AText>
            <AText variant="bodyStrong" style={{ fontSize: 15 }}>
              {money(rates.cashBuying, 4)}
            </AText>
          </View>
          <View style={{ flex: 1 }}>
            <AText variant="caption" color={c.muted}>
              {t("appSelling")}
            </AText>
            <AText variant="bodyStrong" style={{ fontSize: 15 }}>
              {money(rates.selling, 4)}
            </AText>
          </View>
        </View>
        <Gap h={16} />
        <Button title={t("appSendMoney")} iconRight="arrow-forward" onPress={() => router.push("/send")} />
      </View>

      <Gap h={16} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {ACTIONS.map((a) => (
          <Pressable
            key={a.label}
            accessibilityRole="button"
            accessibilityLabel={t(a.label)}
            onPress={() => router.push(a.to as any)}
            style={({ pressed }) => ({
              flex: 1,
              height: 78,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: c.line,
              backgroundColor: c.card,
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Ionicons name={a.icon} size={22} color={brand} />
            <AText variant="caption" weight="semibold" numberOfLines={1} style={{ fontSize: 12 }}>
              {t(a.label)}
            </AText>
          </Pressable>
        ))}
      </View>

      <Gap h={22} />
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <AText variant="h2">{t("appRecentTransfers")}</AText>
        <Pressable accessibilityRole="link" onPress={() => router.push("/(tabs)/activity")} hitSlop={10}>
          <AText variant="smallStrong" color={brand}>
            {t("appSeeAll")}
          </AText>
        </Pressable>
      </View>
      <Gap h={4} />
      {txs.length === 0 ? (
        <Card>
          <AText variant="small" color={c.muted} align="center">
            {t("appNoTransfers")}
          </AText>
        </Card>
      ) : (
        txs.slice(0, 3).map((tx, i, arr) => <TxRow key={tx.id} tx={tx} last={i === arr.length - 1} />)
      )}
    </Screen>
  );
}
