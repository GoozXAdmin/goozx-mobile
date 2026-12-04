import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Button, Gap, Header, Screen, money } from "@/components/ui";
import { SendSteps } from "@/components/send-steps";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import {
  calcFee,
  checkLimits,
  fallbackBreakdown,
  getSelectedBank,
  liveBreakdown,
  saveAmountStep,
  type Breakdown,
  type PaymentMethod,
} from "@/lib/send-flow";
import { tap, warn } from "@/lib/haptics";

const METHODS: { id: PaymentMethod; label: TKey; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: "ach", label: "appChipBank", icon: "business-outline" },
  { id: "wallet_balance", label: "appAirxWallet", icon: "wallet-outline" },
  { id: "mastercard", label: "appChipCard", icon: "card-outline" },
];

export default function Amount() {
  const { c } = useTheme();
  const { t } = useT();
  const { session } = useAuth();
  const { height } = useWindowDimensions();
  // Read once: the selected bank doesn't change while this screen is open.
  const bank = useMemo(() => getSelectedBank(), []);
  const [amount, setAmount] = useState(() => sessionStorage.getItem("remittance_send_amount") || "100");
  const [method, setMethod] = useState<PaymentMethod>(
    () => (sessionStorage.getItem("remittance_payment_method") as PaymentMethod) || "ach"
  );
  // The server's quote for the current bank and amount; breakdown is null when the server couldn't give one.
  const [live, setLive] = useState<{ key: string; breakdown: Breakdown | null } | null>(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // The first key press replaces the suggested amount instead of adding to it.
  const [edited, setEdited] = useState(false);
  const reqId = useRef(0);

  useEffect(() => {
    if (!bank) router.replace("/send");
  }, [bank]);

  // Show the local estimate at once, then swap in the server's breakdown when it arrives.
  const quoteKey = `${bank?.code}:${amount}`;
  const estimate = useMemo(() => (bank ? fallbackBreakdown(bank, Number(amount)) : null), [bank, amount]);
  const quote = live?.key === quoteKey ? live.breakdown : undefined;
  const breakdown = quote ?? estimate;

  useEffect(() => {
    if (!bank) return;
    const id = ++reqId.current;
    const timer = setTimeout(async () => {
      const result = await liveBreakdown(bank, Number(amount));
      if (id === reqId.current) setLive({ key: `${bank.code}:${amount}`, breakdown: result });
    }, 350);
    return () => clearTimeout(timer);
  }, [bank, amount, retry]);

  if (!bank) return null;

  const n = Number(amount) || 0;
  const cardAllowed = bank.mastercardEnabled !== false;
  const activeMethod = !cardAllowed && method === "mastercard" ? "ach" : method;
  const fee = calcFee(n, activeMethod);
  const receive = (breakdown?.convertedAmount ?? 0) + (breakdown?.giftAmount ?? 0);
  const compact = height < 720;

  const press = (k: string) => {
    tap();
    setError("");
    const first = !edited;
    setEdited(true);
    setAmount((a) => {
      if (first && k !== "back") return k === "." ? "0." : k;
      if (k === "back") return a.length <= 1 ? "0" : a.slice(0, -1);
      if (k === ".") return a.includes(".") ? a : a + ".";
      if (a.includes(".") && a.split(".")[1].length >= 2) return a;
      if (a.replace(".", "").length >= 7) return a;
      return a === "0" ? k : a + k;
    });
  };

  const next = async () => {
    setBusy(true);
    const problem = await checkLimits(n, session?.token);
    setBusy(false);
    if (problem) {
      warn();
      return setError(problem === "amountEnterValid" ? t("amountEnterValid") : problem);
    }
    if (quote === undefined) return setError(t("amountCalculating"));
    if (quote === null) {
      warn();
      setRetry((r) => r + 1);
      return setError(t("appRateUnavailable"));
    }
    saveAmountStep(amount, quote, bank, activeMethod);
    router.push("/send/recipient");
  };

  return (
    <Screen edges={["top", "bottom"]} scroll={false} padded>
      <Header title={t("amountPageTitle")} step="2 / 4" />
      <SendSteps step={1} />
      <View style={{ gap: 8 }}>
        <View
          style={{
            backgroundColor: c.card,
            borderWidth: 1.5,
            borderColor: c.purple,
            borderRadius: 18,
            paddingHorizontal: 16,
            paddingVertical: compact ? 10 : 14,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View style={{ flex: 1 }}>
            <AText variant="caption" color={c.muted}>
              {t("appYouSend")}
            </AText>
            <AText variant="money" style={{ fontSize: compact ? 30 : 34 }} accessibilityLiveRegion="polite">
              ${amount}
            </AText>
          </View>
          <View style={{ height: 34, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.chip, justifyContent: "center" }}>
            <AText variant="smallStrong">USD</AText>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 24 }}>
          <View style={{ height: 18, borderLeftWidth: 2, borderStyle: "dashed", borderColor: c.routeBase }} />
          <AText variant="caption" color={c.sub} numberOfLines={1} style={{ flex: 1 }}>
            × {money(breakdown?.exchangeRate ?? 0, 2)} {bank.shortName || bank.name}
            {breakdown?.giftPercentage ? `  ·  +${breakdown.giftPercentage}% ${t("appGift")}` : ""}
          </AText>
        </View>
        <View
          style={{
            backgroundColor: c.purpleSoft,
            borderRadius: 18,
            paddingHorizontal: 16,
            paddingVertical: compact ? 10 : 14,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <View style={{ flex: 1 }}>
            <AText variant="caption" color={c.mode === "dark" ? c.purpleDeep : c.purpleDeep}>
              {t("appRecipientGets")}
            </AText>
            <AText variant="title" style={{ fontSize: compact ? 24 : 28 }}>
              {money(receive)}
            </AText>
            {breakdown?.giftAmount ? (
              <AText variant="caption" weight="semibold" color={c.pinkText}>
                {t("appInclGift", { amount: money(breakdown.giftAmount) })}
              </AText>
            ) : null}
          </View>
          <View style={{ height: 34, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.card, justifyContent: "center" }}>
            <AText variant="smallStrong">ETB</AText>
          </View>
        </View>
      </View>

      <Gap h={compact ? 8 : 12} />
      <AText variant="label" color={c.sub}>
        {t("appPayWith")}
      </AText>
      <Gap h={6} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {METHODS.map((m) => {
          const on = activeMethod === m.id;
          const disabled = m.id === "mastercard" && !cardAllowed;
          return (
            <Pressable
              key={m.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled }}
              disabled={disabled}
              onPress={() => {
                tap();
                setMethod(m.id);
              }}
              style={{
                flex: 1,
                minHeight: 60,
                borderRadius: 12,
                borderWidth: on ? 2 : 1,
                borderColor: on ? c.purple : c.line,
                backgroundColor: on ? c.purpleSoft : c.card,
                padding: 9,
                opacity: disabled ? 0.4 : 1,
                gap: 2,
              }}
            >
              <AText variant="smallStrong" numberOfLines={1} style={{ fontSize: 13 }}>
                {t(m.label)}
              </AText>
              <AText variant="caption" color={c.muted} numberOfLines={1}>
                ${money(calcFee(n, m.id))} {t("appFee")}
              </AText>
            </Pressable>
          );
        })}
      </View>

      {error ? (
        <>
          <Gap h={8} />
          <Banner tone="danger" icon="alert-circle-outline" text={error} />
        </>
      ) : null}

      <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", marginTop: 6 }}>
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"].map((k) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={k === "back" ? t("appDelete") : k}
            onPress={() => press(k)}
            style={({ pressed }) => ({
              width: "33.33%",
              height: "25%",
              minHeight: 40,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 12,
              backgroundColor: pressed ? c.chip : "transparent",
            })}
          >
            {k === "back" ? (
              <Ionicons name="backspace-outline" size={24} color={c.ink} />
            ) : (
              <AText variant="title" style={{ fontSize: 24 }}>
                {k}
              </AText>
            )}
          </Pressable>
        ))}
      </View>

      <Button
        title={`${t("appContinue")}  ·  $${money(n + fee)}`}
        loading={busy}
        disabled={n <= 0}
        onPress={next}
        style={{ marginBottom: 4 }}
      />
    </Screen>
  );
}
