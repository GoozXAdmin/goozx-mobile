import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, RefreshControl, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Button, Card, Gap, Screen, money } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { loadBankRates, useRates, type BankRate } from "@/lib/data";
import { BankLogo } from "@/components/bank-logo";

export default function Rates() {
  const { c } = useTheme();
  const { t } = useT();
  const rates = useRates();
  const [banks, setBanks] = useState<BankRate[] | null>(null);
  const [q, setQ] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadBankRates().then(setBanks);
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    await rates.reload();
    setBanks(await loadBankRates());
    setRefreshing(false);
  };

  const list = useMemo(() => (banks ?? []).filter((b) => b.name.toLowerCase().includes(q.trim().toLowerCase())), [banks, q]);
  const best = list[0]?.usdToEtb;

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.purple} />}>
      <Gap h={8} />
      <AText variant="title">{t("ratesPageTitle")}</AText>
      <AText variant="small" color={c.sub} style={{ marginTop: 4 }}>
        {t("ratesPageSubtitle")}
      </AText>
      <Gap h={16} />
      <Card soft>
        <AText variant="label" color={c.mode === "dark" ? c.purpleDeep : c.purpleDeep}>
          {rates.live ? t("dashboardLiveRatesCbe") : t("appReferenceRate")}
        </AText>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 8 }}>
          <AText variant="bodyStrong" color={c.sub}>
            $1 =
          </AText>
          <AText variant="money">{rates.loading ? "—" : money(rates.usdToEtb, 4)}</AText>
          <AText variant="bodyStrong" color={c.pinkText}>
            ETB
          </AText>
        </View>
        <AText variant="caption" color={c.muted} style={{ marginTop: 6 }}>
          {t("ratesIndicativeNote").replace(/\s+[—–]\s+/g, ". ")}
        </AText>
        {rates.live && rates.updated ? (
          <AText variant="caption" color={c.muted} style={{ marginTop: 2 }}>
            {t("appUpdatedAt", {
              time: new Date(rates.updated).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
            })}
          </AText>
        ) : null}
      </Card>
      <Gap h={20} />
      <AText variant="h2">{t("ratesBankRateComparison")}</AText>
      <Gap h={10} />
      <View
        style={{
          height: 48,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: c.line,
          backgroundColor: c.card,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingHorizontal: 14,
        }}
      >
        <Ionicons name="search" size={18} color={c.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t("ratesSearchPlaceholder")}
          placeholderTextColor={c.faint}
          accessibilityLabel={t("ratesSearchPlaceholder")}
          style={{ flex: 1, color: c.ink, fontSize: 15, fontFamily: "Geist_500Medium" }}
        />
      </View>
      <Gap h={12} />
      {banks === null ? (
        <ActivityIndicator color={c.purple} style={{ marginTop: 20 }} />
      ) : list.length === 0 ? (
        <Card>
          <AText variant="small" color={c.muted} align="center">
            {banks.length === 0 ? t("ratesUnavailable") : t("ratesNoBanksMatch")}
          </AText>
        </Card>
      ) : (
        <View style={{ backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, paddingHorizontal: 14 }}>
          {list.map((b, i) => {
            return (
              <View
                key={b.code}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 12,
                  borderBottomWidth: i === list.length - 1 ? 0 : 1,
                  borderBottomColor: c.lineSoft,
                }}
              >
                <BankLogo code={b.code} name={b.name} size={42} />
                <View style={{ flex: 1 }}>
                  <AText variant="bodyStrong" style={{ fontSize: 15 }} numberOfLines={1}>
                    {b.name}
                  </AText>
                  <AText variant="caption" color={c.muted}>
                    {t("ratesBuyingRate")}
                    {b.usdToEtb === best ? ` · ${t("sendBestRate")}` : ""}
                  </AText>
                </View>
                <AText variant="bodyStrong">{money(b.usdToEtb, 2)}</AText>
              </View>
            );
          })}
        </View>
      )}
      <Gap h={18} />
      <Button title={t("ratesSendWithRate")} iconRight="arrow-forward" onPress={() => router.push("/send")} />
    </Screen>
  );
}
