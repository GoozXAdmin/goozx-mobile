import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Button, Gap, Header, Screen, Segmented } from "@/components/ui";
import { SendSteps } from "@/components/send-steps";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { BankLogo } from "@/components/bank-logo";
import { getSelectedBank, loadBanks, selectBank, toSafeNumber, type Bank } from "@/lib/send-flow";
import { tap } from "@/lib/haptics";
import { useOnMount } from "@/lib/hooks";

type Kind = "bank" | "mobile_wallet";

export default function ChooseBank() {
  const { c } = useTheme();
  const { t } = useT();
  const [banks, setBanks] = useState<Bank[] | null>(null);
  const [error, setError] = useState<string>();
  const [kind, setKind] = useState<Kind>("bank");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(getSelectedBank()?.code ?? null);

  const load = () => {
    setBanks(null);
    setError(undefined);
    loadBanks().then(({ banks: b, error: e }) => {
      setBanks(b);
      setError(e);
      if (!picked && b.length) setPicked(b.find((x) => x.type === "bank")?.code ?? b[0].code);
    });
  };
  useOnMount(load);

  const all = useMemo(() => banks ?? [], [banks]);
  // "Best rate" and "Top gift" tags go to the banks with the highest values.
  const tags = useMemo(() => {
    const onlyBanks = all.filter((b) => b.type === "bank");
    const bestRate = Math.max(...onlyBanks.map((b) => toSafeNumber(b.exchangeRate, 0)));
    const topGift = Math.max(...onlyBanks.map((b) => toSafeNumber(b.giftPercentage, 0)));
    return { bestRate, topGift };
  }, [all]);

  const list = all.filter((b) => b.type === kind && b.name.toLowerCase().includes(q.trim().toLowerCase()));
  const selected = all.find((b) => b.code === picked) ?? null;

  const next = () => {
    if (!selected) return;
    selectBank(selected);
    router.push("/send/amount");
  };

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={
        <View style={{ gap: 10 }}>
          {selected ? (
            <AText variant="small" color={c.sub}>
              {t("appSelected")}: <AText variant="smallStrong">{selected.name}</AText>
            </AText>
          ) : null}
          <Button title={t("appContinue")} iconRight="arrow-forward" disabled={!selected} onPress={next} />
        </View>
      }
    >
      <Header close title={t("appSendMoney")} step="1 / 4" />
      <SendSteps step={0} />
      <Gap h={8} />
      <AText variant="title">{t("appWhereMoneyGoing")}</AText>
      <AText variant="small" color={c.sub} style={{ marginTop: 4 }}>
        {t("appRatesGiftsLive")}
      </AText>
      <Gap h={14} />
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
          paddingLeft: 14,
          paddingRight: 6,
        }}
      >
        <Ionicons name="search" size={18} color={c.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={kind === "bank" ? t("appSearchBanks") : t("appSearchWallets")}
          placeholderTextColor={c.faint}
          accessibilityLabel={t("appSearchBanks")}
          style={{ flex: 1, color: c.ink, fontSize: 15, fontFamily: "Geist_500Medium" }}
        />
        {q ? (
          <Pressable
            accessibilityLabel={t("appClear")}
            onPress={() => setQ("")}
            style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: c.chip, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="close" size={16} color={c.purple} />
          </Pressable>
        ) : null}
      </View>
      <Gap h={12} />
      <Segmented<Kind>
        value={kind}
        onChange={setKind}
        options={[
          { value: "bank", label: t("appBanks"), count: all.filter((b) => b.type === "bank").length },
          { value: "mobile_wallet", label: t("sendBankMobileWallets"), count: all.filter((b) => b.type === "mobile_wallet").length },
        ]}
      />
      <Gap h={12} />
      {banks === null ? (
        <ActivityIndicator color={c.purple} style={{ marginTop: 24 }} />
      ) : error && !all.length ? (
        <View style={{ gap: 12 }}>
          <Banner tone="danger" text={t("appBanksUnavailable")} />
          <Button title={t("appTryAgain")} variant="secondary" icon="refresh" onPress={load} />
        </View>
      ) : list.length === 0 ? (
        <View style={{ alignItems: "center", paddingVertical: 32, gap: 6 }}>
          <Ionicons name="search" size={26} color={c.faint} />
          <AText variant="bodyStrong">{t("appNoMatch", { q })}</AText>
          <AText variant="small" color={c.muted}>
            {t("appNoMatchHint")}
          </AText>
        </View>
      ) : (
        <View
          accessibilityRole="radiogroup"
          style={{ backgroundColor: c.card, borderRadius: 16, borderWidth: 1, borderColor: c.line, overflow: "hidden" }}
        >
          {list.map((b, i) => {
            const on = b.code === picked;
            const rate = toSafeNumber(b.exchangeRate, 0);
            const gift = toSafeNumber(b.giftPercentage, 0);
            const tag =
              b.type === "bank" && rate && rate === tags.bestRate
                ? "best"
                : b.type === "bank" && gift && gift === tags.topGift
                  ? "gift"
                  : null;
            return (
              <Pressable
                key={b.code}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={b.name}
                onPress={() => {
                  tap();
                  setPicked(b.code);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 14,
                  backgroundColor: on ? (c.mode === "dark" ? c.chip : "#F7F2FC") : c.card,
                  borderBottomWidth: i === list.length - 1 ? 0 : 1,
                  borderBottomColor: c.lineSoft,
                  borderLeftWidth: 3,
                  borderLeftColor: on ? c.purple : "transparent",
                }}
              >
                <BankLogo code={b.code} logoPath={b.logo} name={b.name} size={46} selected={on} />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <AText variant="bodyStrong" style={{ fontSize: 15 }}>
                      {b.name}
                    </AText>
                    {tag ? (
                      <View
                        style={{
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                          borderRadius: 5,
                          backgroundColor: tag === "best" ? c.purpleSoft : c.pinkSoft,
                        }}
                      >
                        <AText
                          variant="caption"
                          weight="bold"
                          color={tag === "best" ? (c.mode === "dark" ? c.purpleDeep : c.purpleDeep) : c.pinkText}
                          style={{ fontSize: 10 }}
                        >
                          {tag === "best" ? t("sendBestRate").toUpperCase() : t("sendTopGift").toUpperCase()}
                        </AText>
                      </View>
                    ) : null}
                  </View>
                  <AText variant="caption" color={c.muted}>
                    {b.type === "mobile_wallet" ? t("appMobileWallet") : rate ? `$1 = ${rate.toFixed(2)} ETB` : t("sendLiveRatePending")}
                  </AText>
                </View>
                {gift ? (
                  <View style={{ alignItems: "flex-end" }}>
                    <AText variant="bodyStrong" color={c.pinkText}>
                      +{gift}%
                    </AText>
                    <AText variant="caption" color={c.muted} style={{ fontSize: 11 }}>
                      {t("appGift")}
                    </AText>
                  </View>
                ) : null}
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    borderWidth: on ? 7 : 2,
                    borderColor: on ? c.purple : c.routeBase,
                    backgroundColor: c.card,
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
