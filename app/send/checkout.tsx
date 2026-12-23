import { isPersonName } from "@/lib/validation";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Button, Card, Field, Gap, Header, Screen, Segmented, money } from "@/components/ui";
import { ChoiceSheet } from "@/components/language-sheet";
import { CodeInput } from "@/components/code-input";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import {
  WALLET_COUNTRIES,
  abaChecksum,
  friendlyError,
  loadReview,
  payWithAch,
  payWithCard,
  payWithWallet,
  reviewTotals,
  sendWalletCode,
  validateCard,
  type WalletCountry,
} from "@/lib/send-flow";
import { success, warn } from "@/lib/haptics";

const CARD_COUNTRIES = [
  { value: "US", label: "United States" },
  { value: "CA", label: "Canada" },
  { value: "GB", label: "United Kingdom" },
  { value: "AE", label: "United Arab Emirates" },
  { value: "SA", label: "Saudi Arabia" },
];

const digits = (s: string, max: number) => s.replace(/\D/g, "").slice(0, max);
const formatCard = (s: string) =>
  digits(s, 19)
    .replace(/(.{4})/g, "$1 ")
    .trim();
const formatExpiry = (s: string) => {
  const d = digits(s, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

export default function Checkout() {
  const { c } = useTheme();
  const { t } = useT();
  const { transactionId } = useLocalSearchParams<{ transactionId: string }>();
  const [data] = useState(() => loadReview());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!data || !transactionId) router.replace("/send");
  }, [data, transactionId]);

  // Cards are charged through MPGS hosted checkout (WebView) — no PAN in-app.
  useEffect(() => {
    const m = data?.paymentMethod;
    if ((m === "mastercard" || m === "visa") && transactionId) {
      router.replace({ pathname: "/send/mpgs-checkout", params: { transactionId } });
    }
  }, [data, transactionId]);
  if (!data || !transactionId) return null;

  const method = data.paymentMethod;
  const { total } = reviewTotals(data, method);

  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    setBusy(true);
    try {
      await fn();
      success();
      router.replace("/send/success");
    } catch (e: any) {
      warn();
      setError(e?.message ? friendlyError(e.message) : t("appPaymentFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <Header title={method === "ach" ? t("appPayFromBank") : method === "wallet_balance" ? t("appPayWithWallet") : t("appPayWithCard")} />
      <Card soft style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
          <AText variant="label" color={c.muted}>
            {t("reviewTotalToPay").toUpperCase()}
          </AText>
          <AText variant="title" style={{ fontSize: 26 }}>
            ${money(total)}
          </AText>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <AText variant="caption" color={c.muted}>
            {t("appTo")}
          </AText>
          <AText variant="smallStrong" numberOfLines={1}>
            {data.bankData.accountHolderName}
          </AText>
        </View>
      </Card>
      <Gap h={18} />
      {method === "ach" ? (
        <AchForm busy={busy} onPay={(b) => run(() => payWithAch(transactionId, b))} />
      ) : method === "wallet_balance" ? (
        <WalletForm
          busy={busy}
          transactionId={transactionId}
          onError={setError}
          onPay={(otp) => run(() => payWithWallet(transactionId, otp))}
        />
      ) : (
        <CardForm busy={busy} onPay={() => run(() => payWithCard(transactionId))} />
      )}
      {error ? (
        <>
          <Gap h={12} />
          <Banner tone="danger" icon="alert-circle-outline" text={error} />
        </>
      ) : null}
      <Gap h={16} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}>
        <Ionicons name="lock-closed" size={13} color={c.muted} />
        <AText variant="caption" color={c.muted}>
          {t("appSecurePayment")}
        </AText>
      </View>
    </Screen>
  );
}

function AchForm({
  busy,
  onPay,
}: {
  busy: boolean;
  onPay: (b: { routingNumber: string; accountNumber: string; accountType: "checking" | "savings"; accountHolderName: string }) => void;
}) {
  const { t } = useT();
  const [routing, setRouting] = useState("");
  const [account, setAccount] = useState("");
  const [confirmAcc, setConfirmAcc] = useState("");
  const [type, setType] = useState<"checking" | "savings">("checking");
  const [holder, setHolder] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});

  const submit = () => {
    const e: Record<string, string> = {};
    if (!/^\d{9}$/.test(routing)) e.routing = t("appRoutingLength");
    else if (!abaChecksum(routing)) e.routing = t("appRoutingInvalid");
    if (!/^\d{4,17}$/.test(account)) e.account = t("appAccountLength");
    if (confirmAcc !== account) e.confirm = t("appAccountsMismatch");
    if (!holder.trim()) e.holder = t("appRequired");
    else if (!isPersonName(holder)) e.holder = t("appNameLettersOnly");
    setErrs(e);
    if (Object.keys(e).length) return warn();
    onPay({ routingNumber: routing, accountNumber: account, accountType: type, accountHolderName: holder });
  };

  return (
    <View style={{ gap: 14 }}>
      <Segmented
        options={[
          { value: "checking", label: t("appChecking") },
          { value: "savings", label: t("appSavings") },
        ]}
        value={type}
        onChange={setType}
      />
      <Field label={t("appAccountHolder")} value={holder} onChangeText={setHolder} autoComplete="name" error={errs.holder} />
      <Field
        label={t("appRoutingNumber")}
        value={routing}
        onChangeText={(v) => setRouting(digits(v, 9))}
        keyboardType="number-pad"
        error={errs.routing}
        ok={routing.length === 9 && abaChecksum(routing)}
      />
      <Field
        label={t("appAccountNumber")}
        value={account}
        onChangeText={(v) => setAccount(digits(v, 17))}
        keyboardType="number-pad"
        secureTextEntry
        error={errs.account}
      />
      <Field
        label={t("appConfirmAccountNumber")}
        value={confirmAcc}
        onChangeText={(v) => setConfirmAcc(digits(v, 17))}
        keyboardType="number-pad"
        secureTextEntry
        error={errs.confirm}
        ok={!!confirmAcc && confirmAcc === account}
      />
      <Button title={t("appAuthorizePay")} icon="lock-closed-outline" loading={busy} onPress={submit} />
    </View>
  );
}

function WalletForm({
  busy,
  transactionId,
  onError,
  onPay,
}: {
  busy: boolean;
  transactionId: string;
  onError: (s: string) => void;
  onPay: (otp: string) => void;
}) {
  const { c } = useTheme();
  const { t } = useT();
  const [country, setCountry] = useState<WalletCountry>("USA");
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [otp, setOtp] = useState("");
  const [sending, setSending] = useState(false);
  const [wait, setWait] = useState(0);
  const cfg = WALLET_COUNTRIES.find((w) => w.value === country)!;

  useEffect(() => {
    if (!wait) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const send = async () => {
    onError("");
    if (phone.length < cfg.minLength) return onError(t("appPhoneInvalid"));
    setSending(true);
    try {
      const r = await sendWalletCode(transactionId, phone, country);
      setSentTo(r.sentTo);
      setWait(45);
    } catch (e: any) {
      warn();
      onError(e?.message ? friendlyError(e.message) : t("appPaymentFailed"));
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)}>
        <View pointerEvents="none">
          <Field
            label={t("appWalletCountry")}
            value={`${cfg.label}  ${cfg.dialCode}`}
            editable={false}
            right={<Ionicons name="chevron-down" size={18} color={c.muted} />}
          />
        </View>
      </Pressable>
      <Field
        label={t("appWalletPhone")}
        value={phone}
        onChangeText={(v) => setPhone(digits(v, cfg.maxLength))}
        keyboardType="phone-pad"
        placeholder={cfg.placeholder}
        autoComplete="tel"
      />
      {!sentTo ? (
        <Button title={t("appSendWalletCode")} icon="phone-portrait-outline" loading={sending} onPress={send} />
      ) : (
        <>
          <AText variant="small" color={c.sub}>
            {t("appCodeSentTo", { to: sentTo })}
          </AText>
          <CodeInput value={otp} onChange={setOtp} />
          <Pressable disabled={wait > 0 || sending} onPress={send} style={{ alignSelf: "center", padding: 6 }}>
            <AText variant="smallStrong" color={wait > 0 ? c.muted : c.purple}>
              {wait > 0 ? t("appResendIn", { s: wait }) : t("appResendCode")}
            </AText>
          </Pressable>
          <Button
            title={t("appAuthorizePay")}
            icon="lock-closed-outline"
            loading={busy}
            disabled={otp.length !== 6}
            onPress={() => onPay(otp)}
          />
        </>
      )}
      <ChoiceSheet
        visible={open}
        title={t("appWalletCountry")}
        options={WALLET_COUNTRIES.map((w) => ({ value: w.value, label: w.label, sub: w.dialCode }))}
        value={country}
        onPick={setCountry}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

function CardForm({ busy, onPay }: { busy: boolean; onPay: () => void }) {
  const { c } = useTheme();
  const { t } = useT();
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [country, setCountry] = useState("US");
  const [open, setOpen] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});

  const submit = () => {
    const e = validateCard({ name, number, expiry, cvv, country });
    const translated: Record<string, string> = {};
    for (const [k, v] of Object.entries(e)) if (v) translated[k] = t(v as any);
    setErrs(translated);
    if (Object.keys(translated).length) return warn();
    onPay();
  };

  return (
    <View style={{ gap: 14 }}>
      <Field label={t("appCardholderName")} value={name} onChangeText={setName} autoComplete="cc-name" error={errs.name} />
      <Field
        label={t("appCardNumber")}
        value={number}
        onChangeText={(v) => setNumber(formatCard(v))}
        keyboardType="number-pad"
        autoComplete="cc-number"
        placeholder="0000 0000 0000 0000"
        error={errs.number}
      />
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field
            label={t("appExpiry")}
            value={expiry}
            onChangeText={(v) => setExpiry(formatExpiry(v))}
            keyboardType="number-pad"
            placeholder="MM/YY"
            autoComplete="cc-exp"
            error={errs.expiry}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="CVV"
            value={cvv}
            onChangeText={(v) => setCvv(digits(v, 4))}
            keyboardType="number-pad"
            secureTextEntry
            autoComplete="cc-csc"
            error={errs.cvv}
          />
        </View>
      </View>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)}>
        <View pointerEvents="none">
          <Field
            label={t("appBillingCountry")}
            value={CARD_COUNTRIES.find((x) => x.value === country)?.label}
            editable={false}
            error={errs.country}
            right={<Ionicons name="chevron-down" size={18} color={c.muted} />}
          />
        </View>
      </Pressable>
      <Button title={t("appAuthorizePay")} icon="lock-closed-outline" loading={busy} onPress={submit} />
      <ChoiceSheet
        visible={open}
        title={t("appBillingCountry")}
        options={CARD_COUNTRIES}
        value={country}
        onPick={setCountry}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}
