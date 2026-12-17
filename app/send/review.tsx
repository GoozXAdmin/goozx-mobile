import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import {
  AText,
  Banner,
  Button,
  Card,
  Checkbox,
  DetailRow,
  Field,
  Gap,
  Header,
  ListRow,
  Logo,
  Screen,
  money,
  shadow,
} from "@/components/ui";
import { ChoiceSheet } from "@/components/language-sheet";
import { SendSteps } from "@/components/send-steps";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import {
  LARGE_TRANSFER_USD,
  SOURCE_OF_FUNDS,
  TRANSFER_PURPOSES,
  acknowledgeDisclosure,
  cancelDisclosure,
  createDisclosure,
  initiateTransfer,
  loadReview,
  reviewTotals,
  type ReviewData,
} from "@/lib/send-flow";
import { tap, warn } from "@/lib/haptics";
import { useOnMount } from "@/lib/hooks";

const METHOD_LABEL = { ach: "appUsBank", wallet_balance: "appAirxWallet", mastercard: "appCard", visa: "appCard" } as const;

export default function Review() {
  const { c } = useTheme();
  const { t } = useT();
  const { session, user, confirmWithBiometrics, biometricEnabled, biometric } = useAuth();
  const [data] = useState<ReviewData | null>(() => loadReview());
  const [checked, setChecked] = useState(false);
  const [disclosure, setDisclosure] = useState<string | null>(null);
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState("");
  const [source, setSource] = useState("employment_income");
  const [sourceOpen, setSourceOpen] = useState(false);
  const [purposeChoice, setPurposeChoice] = useState<string>("");
  const [purposeOpen, setPurposeOpen] = useState(false);
  const [purposeOther, setPurposeOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useOnMount(() => {
    if (!data) {
      router.replace("/send");
      return;
    }
    createDisclosure(data, data.paymentMethod, session?.token).then((r) => {
      if (r) {
        setDisclosure(r.token);
        setDeadline(r.deadline);
      }
    });
  });

  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const diff = deadline.getTime() - Date.now();
      if (diff <= 0) return setCountdown("00:00");
      setCountdown(`${String(Math.floor(diff / 60000)).padStart(2, "0")}:${String(Math.floor((diff % 60000) / 1000)).padStart(2, "0")}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadline]);

  if (!data) return null;
  const method = data.paymentMethod;
  const { fee, total, receiveTotal, giftAmount } = reviewTotals(data, method);
  const expired = countdown === "00:00";
  const large = data.amount >= LARGE_TRANSFER_USD;
  // Small transfers keep the website's default; large ones use the sender's own reason.
  const purpose = !large ? data.purpose : purposeChoice === "Other" ? purposeOther.trim() : purposeChoice;
  const purposeReady = !large || (purposeChoice !== "" && (purposeChoice !== "Other" || purposeOther.trim().length >= 3));
  const senderFirst = (user as any)?.firstName || user?.name?.split(" ")[0] || t("appYou");

  const onCheck = () => {
    tap();
    const next = !checked;
    setChecked(next);
    if (next) acknowledgeDisclosure(disclosure, session?.token);
  };

  const confirm = async () => {
    if (!checked || expired || busy || !purposeReady) return;
    setError("");
    const ok = await confirmWithBiometrics(t("appConfirmTransfer"));
    if (!ok) return;
    setBusy(true);
    const res = await initiateTransfer(data, method, purpose, source, session?.token);
    if (res.warning) setNotice(res.warning);
    if (res.transactionId) {
      // Card and bank sends confirm with a transaction OTP before checkout;
      // wallet keeps its own push-OTP inside checkout.
      const next = method === "wallet_balance" ? "/send/checkout" : "/send/otp";
      router.push({ pathname: next, params: { transactionId: res.transactionId } });
    } else {
      warn();
      setError(res.error || "Initiation failed");
    }
    setBusy(false);
  };

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={
        <Button
          title={
            busy ? t("reviewProcessing") : biometricEnabled ? t("appConfirmWith", { method: biometric.label }) : t("reviewConfirmSend")
          }
          icon={
            biometricEnabled ? (biometric.label.includes("Face") ? "scan-outline" : "finger-print-outline") : "shield-checkmark-outline"
          }
          loading={busy}
          disabled={!checked || expired || !purposeReady}
          onPress={confirm}
        />
      }
    >
      <Header title={t("reviewPageTitle")} step="4 / 4" />
      <SendSteps step={3} />
      <Gap h={4} />

      {/* Transfer pass */}
      <View style={{ ...shadow(c, 14) }}>
        <View
          style={{
            backgroundColor: c.card,
            borderWidth: 1,
            borderBottomWidth: 0,
            borderColor: c.line,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: 18,
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Logo height={20} />
            <AText variant="label" color={c.muted}>
              {t("reviewLockedRate").toUpperCase()}
            </AText>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 16, gap: 8 }}>
            <View style={{ flex: 1 }}>
              <AText variant="title">USD</AText>
              <AText variant="caption" color={c.muted} numberOfLines={1}>
                {senderFirst}
              </AText>
            </View>
            <Svg width={84} height={28} viewBox="0 0 110 28">
              <Path d="M4 20 Q 55 -6 106 20" fill="none" stroke={c.pink} strokeWidth={2} strokeDasharray="2 6" strokeLinecap="round" />
              <Path d="M52 3 l10 4 -10 4 2 -4z" fill={c.purple} />
            </Svg>
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <AText variant="title">ETB</AText>
              <AText variant="caption" color={c.muted} numberOfLines={1}>
                {data.bankData.accountHolderName.split(" ")[0]} · {data.bankData.bankName.split(" ")[0]}
              </AText>
            </View>
          </View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 14 }}>
            <View>
              <AText variant="label" color={c.muted}>
                {t("appYouSend").toUpperCase()}
              </AText>
              <AText variant="h2" style={{ fontSize: 20 }}>
                ${money(data.amount)}
              </AText>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <AText variant="label" color={c.muted}>
                {t("reviewRecipientGets").toUpperCase()}
              </AText>
              <AText variant="h2" color={c.pinkText} style={{ fontSize: 20 }}>
                {money(receiveTotal)}
              </AText>
            </View>
          </View>
        </View>
        <View style={{ height: 0, borderTopWidth: 2, borderStyle: "dashed", borderColor: c.line, marginHorizontal: 12 }} />
        <View
          style={{
            position: "absolute",
            left: -10,
            top: "50%",
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: c.bg,
            marginTop: -6,
          }}
        />
        <View
          style={{
            position: "absolute",
            right: -10,
            top: "50%",
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: c.bg,
            marginTop: -6,
          }}
        />
        <View
          style={{
            backgroundColor: c.card,
            borderWidth: 1,
            borderTopWidth: 0,
            borderColor: c.line,
            borderBottomLeftRadius: 20,
            borderBottomRightRadius: 20,
            padding: 18,
            flexDirection: "row",
            flexWrap: "wrap",
            rowGap: 12,
          }}
        >
          {[
            [t("appRate"), `${money(data.exchangeRate, 4)} ETB`],
            [t("reviewGiftBonus"), giftAmount ? `+${money(giftAmount)} ETB` : t("appNone")],
            [t("reviewTransferFee"), `$${money(fee)}`],
            [t("reviewEta"), t("appWithinAMinute")],
          ].map(([k, v], i) => (
            <View key={k} style={{ width: "50%" }}>
              <AText variant="label" color={c.muted}>
                {String(k).toUpperCase()}
              </AText>
              <AText variant="smallStrong" color={i === 1 && giftAmount ? c.pinkText : c.ink}>
                {v}
              </AText>
            </View>
          ))}
        </View>
      </View>

      <Gap h={16} />
      <Card style={{ paddingVertical: 2 }}>
        <ListRow
          icon="person-outline"
          title={data.bankData.accountHolderName}
          subtitle={`${data.bankData.bankName} · ••••${data.bankData.accountNumber.slice(-4)}`}
          onPress={() => router.back()}
        />
        <ListRow
          icon="card-outline"
          title={t(METHOD_LABEL[method])}
          subtitle={t("appChangeOnAmount")}
          onPress={() => router.dismissTo("/send/amount")}
          last
        />
      </Card>

      {large ? (
        <>
          <Gap h={12} />
          <Card>
            <AText variant="smallStrong">{t("appPurposeTitle")}</AText>
            <AText variant="caption" color={c.muted} style={{ marginTop: 4 }}>
              {t("appPurposeHint")}
            </AText>
            <Gap h={10} />
            <Pressable
              accessibilityRole="button"
              onPress={() => setPurposeOpen(true)}
              style={{
                minHeight: 48,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: purposeChoice ? c.purple : c.line,
                paddingHorizontal: 14,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <AText variant="smallStrong" color={purposeChoice ? c.ink : c.faint}>
                {purposeChoice ? t(TRANSFER_PURPOSES.find((p) => p.value === purposeChoice)!.key) : t("appPurposeChoose")}
              </AText>
              <Ionicons name="chevron-down" size={18} color={c.muted} />
            </Pressable>
            {purposeChoice === "Other" ? (
              <>
                <Gap h={10} />
                <Field
                  label={t("appPurposeWrite")}
                  value={purposeOther}
                  onChangeText={(v) => setPurposeOther(v.slice(0, 80))}
                  placeholder={t("appPurposeWritePlaceholder")}
                  maxLength={80}
                  autoFocus
                />
              </>
            ) : null}
          </Card>
        </>
      ) : null}

      {large ? (
        <>
          <Gap h={12} />
          <Card>
            <AText variant="smallStrong">Source of Funds Declaration (Required for transfers ≥ $3,000)</AText>
            <AText variant="caption" color={c.muted} style={{ marginTop: 4 }}>
              US regulations require you to declare the source of funds for this transfer.
            </AText>
            <Gap h={10} />
            <Pressable
              accessibilityRole="button"
              onPress={() => setSourceOpen(true)}
              style={{
                minHeight: 48,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: c.line,
                paddingHorizontal: 14,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <AText variant="smallStrong">{SOURCE_OF_FUNDS.find((s) => s.value === source)?.label}</AText>
              <Ionicons name="chevron-down" size={18} color={c.muted} />
            </Pressable>
          </Card>
        </>
      ) : null}

      <Gap h={12} />
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingHorizontal: 4 }}>
        <AText variant="bodyStrong">{t("reviewTotalToPay")}</AText>
        <AText variant="title" style={{ fontSize: 24 }}>
          ${money(total)}
        </AText>
      </View>

      {/* Regulation E pre-payment disclosure, same content as the website */}
      <Gap h={14} />
      <Card style={{ borderColor: checked ? c.purple : c.line }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
            <Ionicons name="shield-checkmark-outline" size={18} color={c.purple} />
            <AText variant="smallStrong" style={{ flex: 1 }}>
              Required Disclosure: Regulation E
            </AText>
          </View>
          {countdown ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Ionicons name="time-outline" size={14} color={c.pinkText} />
              <AText variant="caption" weight="bold" color={c.pinkText}>
                {countdown} to cancel
              </AText>
            </View>
          ) : null}
        </View>
        <Gap h={10} />
        {[
          ["Amount you send", `$${data.amount.toFixed(2)} USD`],
          ["Transfer fee", `$${fee.toFixed(2)} USD (${method === "ach" ? "ACH" : method === "wallet_balance" ? "Wallet" : "Card"})`],
          ["Exchange rate", `1 USD = ${data.exchangeRate.toFixed(4)} ETB`],
          ["Recipient receives", `${receiveTotal.toLocaleString("en-US", { maximumFractionDigits: 2 })} ETB`],
        ].map(([k, v]) => (
          <DetailRow key={k} label={k} value={v} spacing={4} />
        ))}
        <Gap h={8} />
        <AText variant="caption" color={c.sub}>
          You have the right to cancel this transfer within 30 minutes of initiating it and receive a full refund with no fees charged,
          unless the funds have already been picked up or deposited.
        </AText>
        <Gap h={10} />
        <Checkbox
          checked={checked}
          onToggle={onCheck}
          label="I have read and understand the above disclosure, including the exchange rate, fees, and my right to cancel within 30 minutes."
        />
      </Card>
      {expired ? (
        <>
          <Gap h={10} />
          <Banner tone="danger" text={t("appDisclosureExpired")} />
        </>
      ) : null}
      {notice ? (
        <>
          <Gap h={10} />
          <Banner tone="pink" text={notice} />
        </>
      ) : null}
      {error ? (
        <>
          <Gap h={10} />
          <Banner tone="danger" icon="alert-circle-outline" text={error} />
        </>
      ) : null}
      <Gap h={10} />
      <Button
        title={t("appCancelTransfer")}
        variant="ghost"
        onPress={async () => {
          await cancelDisclosure(disclosure, session?.token);
          router.dismissTo("/send/amount");
        }}
      />
      <ChoiceSheet
        visible={purposeOpen}
        title={t("appPurposeTitle")}
        options={TRANSFER_PURPOSES.map((p) => ({ value: p.value as string, label: t(p.key) }))}
        value={purposeChoice}
        onPick={setPurposeChoice}
        onClose={() => setPurposeOpen(false)}
      />
      <ChoiceSheet
        visible={sourceOpen}
        title="Source of funds"
        options={SOURCE_OF_FUNDS}
        value={source}
        onPick={setSource}
        onClose={() => setSourceOpen(false)}
      />
    </Screen>
  );
}
