/**
 * Pay a bill in Ethiopia. Port of the website's src/app/send/bills/page.tsx:
 * same API (billPaymentApi: init, verify, resend-otp, confirm), same validation
 * (reference pattern, service min/max, required detail fields) and the same receipt.
 * The backend sends the code by SMS and takes the payment from the airX wallet.
 */
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Button, Card, DetailRow, Field, Gap, Header, Screen, money } from "@/components/ui";
import { CodeInput } from "@/components/code-input";
import { SelectField } from "@/components/kyc-ui";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { shareText } from "@/lib/share";
import { billPaymentApi, type BillService, type FxBankOption } from "@/lib/web/api/bill-payment-api";
import { BILL_CATEGORIES, BILL_DETAIL_FIELDS, PROVIDER_OPTIONS, type BillCategoryId } from "@/lib/web/bill-payment-config";
import { success, tap, warn } from "@/lib/haptics";
import { useOnMount } from "@/lib/hooks";

const ICONS: Record<BillCategoryId, any> = {
  airtime: "phone-portrait-outline",
  "ethiopian-airlines": "airplane-outline",
  fuel: "car-outline",
  dstv: "tv-outline",
  "us-visa": "document-text-outline",
  waterbill: "water-outline",
  "school-fees": "school-outline",
  housing: "business-outline",
  tax: "receipt-outline",
  "electric-bill": "flash-outline",
};
const OTP_WAIT = 48;
type Step = "service" | "details" | "otp" | "receipt";
type Verification = {
  id: string;
  customerName: string;
  amountEtb: number;
  amountUSD: number;
  feeUsd: number;
  totalUSD: number;
  rate: number;
  expiresAt?: string;
};
type Receipt = {
  transactionId: string;
  receiptNumber: string;
  paidAt: string;
  amountUsd: number;
  totalUsd: number;
  amountEtb: number;
  customerName: string;
  bankName: string;
  reference: string;
  service: string;
  provider: string;
};

/** Same mapping the website uses: service code ELECTRIC_BILL becomes category electric-bill. */
const categoryOf = (s?: BillService | null): BillCategoryId => {
  const id = (s?.code ?? "").toLowerCase().replace(/_/g, "-");
  return (BILL_CATEGORIES.find((c) => c.id === id)?.id ?? BILL_CATEGORIES[0].id) as BillCategoryId;
};

export default function PayBills() {
  const { c } = useTheme();
  const { t } = useT();
  const [step, setStep] = useState<Step>("service");
  const [loading, setLoading] = useState(true);
  const [initError, setInitError] = useState("");
  const [services, setServices] = useState<BillService[]>([]);
  const [banks, setBanks] = useState<FxBankOption[]>([]);
  const [serviceId, setServiceId] = useState("");
  const [bankId, setBankId] = useState("");
  const [provider, setProvider] = useState("");
  const [reference, setReference] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [amount, setAmount] = useState("250");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<Verification | null>(null);
  const [verifyError, setVerifyError] = useState("");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [wait, setWait] = useState(OTP_WAIT);
  const [paying, setPaying] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchInit = async () => {
    try {
      const res = await billPaymentApi.getInitData();
      setServices(res.services || []);
      setBanks(res.banks || []);
      if (res.banks?.[0]) setBankId(res.banks[0].id);
    } catch (e: any) {
      setInitError(e?.message || t("appBillLoadFailed"));
    } finally {
      setLoading(false);
    }
  };
  const load = () => {
    setLoading(true);
    setInitError("");
    fetchInit();
  };
  useOnMount(() => {
    fetchInit();
  });

  useEffect(() => {
    if (step !== "otp" || wait === 0) return;
    const id = setTimeout(() => setWait((w) => (w > 0 ? w - 1 : 0)), 1000);
    return () => clearTimeout(id);
  }, [step, wait]);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const cat = categoryOf(service);
  const fields = BILL_DETAIL_FIELDS[cat] || [];
  const allowedBankCodes = service?.supportedBankCodes || [];
  const eligibleBanks = banks.filter(
    (b) =>
      allowedBankCodes.length === 0 || allowedBankCodes.includes(b.code.toUpperCase()) || allowedBankCodes.includes(b.code.toLowerCase())
  );
  const bank = eligibleBanks.find((b) => b.id === bankId) ?? eligibleBanks[0] ?? null;
  const usd = Number(amount || 0);
  const etbEstimate = verification?.amountEtb ?? usd * (bank?.rate ?? 0);
  const catLabel = (id: BillCategoryId) => t(`appBill_${id.replace(/-/g, "_")}` as TKey);

  const pickService = (s: BillService) => {
    tap();
    setServiceId(s.id);
    const cid = categoryOf(s);
    setProvider(PROVIDER_OPTIONS[cid]?.[0] || s.name);
    setReference("");
    setDetails({});
    setErrors({});
    setVerification(null);
    setVerifyError("");
    setAmount(String(Math.min(Math.max(250, Number(s.minAmountUSD) || 0), Number(s.maxAmountUSD) || 250)));
    setStep("details");
  };

  const reset = () => {
    setVerification(null);
    setVerifyError("");
  };

  /** The website's validateDetails, with messages from the app's text. */
  const validate = () => {
    const e: Record<string, string> = {};
    const ref = reference.trim();
    if (!ref) e.reference = t("appBillErrRef");
    else if (service?.referencePattern) {
      try {
        if (!new RegExp(service.referencePattern).test(ref)) e.reference = t("appBillErrRefFormat");
      } catch {
        if (ref.length < 5) e.reference = t("appBillErrRefFormat");
      }
    } else if (ref.length < 5) e.reference = t("appBillErrRefFormat");
    if (!usd || usd <= 0) e.amount = t("appBillErrAmount");
    else if (service && (usd < Number(service.minAmountUSD) || usd > Number(service.maxAmountUSD))) {
      e.amount = t("appBillErrRange", { min: Number(service.minAmountUSD).toFixed(0), max: Number(service.maxAmountUSD).toFixed(0) });
    }
    fields.forEach((f) => {
      if (f.required && !details[f.id]?.trim()) e[f.id] = t("appBillErrRequired", { field: f.label });
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const verify = async () => {
    if (!validate()) return warn();
    if (!service || !bank) return;
    setVerifying(true);
    setVerifyError("");
    try {
      const r = await billPaymentApi.verifyBill({ serviceId: service.id, bankId: bank.code, reference: reference.trim(), amountUSD: usd });
      setVerification({
        id: r.verificationId,
        customerName: r.customerName,
        amountEtb: r.amounts.amountLocal,
        amountUSD: r.amounts.amountUSD,
        feeUsd: r.amounts.feeUSD,
        totalUSD: r.amounts.totalUSD,
        rate: r.amounts.exchangeRate,
        expiresAt: r.expiresAt,
      });
      setAmount(String(r.amounts.amountUSD));
      success();
    } catch (e: any) {
      warn();
      setVerification(null);
      setVerifyError(e?.message || t("appBillVerifyFailed"));
    } finally {
      setVerifying(false);
    }
  };

  const toOtp = () => {
    setOtp("");
    setOtpError("");
    setWait(OTP_WAIT);
    setStep("otp");
  };

  const resend = async () => {
    if (!verification) return;
    try {
      await billPaymentApi.resendOtp({ verificationId: verification.id });
      setOtp("");
      setOtpError("");
      setWait(OTP_WAIT);
    } catch (e: any) {
      setOtpError(e?.message || t("appKycSomethingWrong"));
    }
  };

  // The code confirms and pays in one call; the backend takes the money from the airX wallet.
  const pay = async () => {
    if (!verification || !service || !bank) return;
    if (otp.length !== 6) return setOtpError(t("appCodeInvalid"));
    setPaying(true);
    setOtpError("");
    try {
      const r = await billPaymentApi.confirmPayment({ verificationId: verification.id, otp });
      const next: Receipt = {
        transactionId: r.transactionId,
        receiptNumber: r.receiptNumber,
        paidAt: r.paidAt,
        amountUsd: r.amountUSD,
        totalUsd: r.totalUSD ?? verification.totalUSD,
        amountEtb: verification.amountEtb,
        customerName: verification.customerName,
        bankName: bank.name,
        reference: r.reference,
        service: service.name,
        provider,
      };
      try {
        sessionStorage.setItem("remittance_bill_payment_receipt", JSON.stringify(next));
      } catch {}
      setReceipt(next);
      success();
      setStep("receipt");
    } catch (e: any) {
      warn();
      const msg = e?.message || t("appBillPayFailed");
      if (/otp/i.test(msg)) setOtp("");
      setOtpError(/insufficient wallet balance/i.test(msg) ? t("appBillNoBalance") : msg);
    } finally {
      setPaying(false);
    }
  };

  const back = () => {
    if (step === "details") return setStep("service");
    if (step === "otp") return setStep("details");
    router.back();
  };

  /* ── Screens ─────────────────────────────────────────── */

  if (step === "receipt" && receipt) {
    const share = async () => {
      const r = await shareText(
        `airX bill payment\n${receipt.service}, ${receipt.provider}\n${receipt.customerName}\n${t("appBillRef")}: ${receipt.reference}\n$${money(receipt.totalUsd)} (${money(receipt.amountEtb)} ETB)\n${t("appReference")}: ${receipt.receiptNumber}`
      );
      if (r === "copied") {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    };
    return (
      <Screen
        edges={["top", "bottom"]}
        footer={
          <View style={{ gap: 10 }}>
            <Button
              title={copied ? t("appReceiptCopied") : t("appShareReceipt")}
              icon={copied ? "checkmark" : "share-outline"}
              variant="secondary"
              onPress={share}
            />
            <Button title={t("appBackHome")} onPress={() => router.replace("/home")} />
          </View>
        }
      >
        <View style={{ alignItems: "center", paddingTop: 36, paddingBottom: 18 }}>
          <View
            style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: c.purple, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="checkmark" size={44} color="#FFFFFF" />
          </View>
          <Gap h={16} />
          <AText variant="title" color={c.purple} align="center">
            {t("appBillPaid")}
          </AText>
          <AText variant="body" color={c.sub} align="center" style={{ marginTop: 6 }}>
            {t("appBillPaidBody", { service: catLabel(cat), name: receipt.customerName })}
          </AText>
        </View>
        <Card>
          {(
            [
              [t("appBillService"), catLabel(cat)],
              [t("appBillProvider"), receipt.provider],
              [t("appBillAccountName"), receipt.customerName],
              [t("appBillRef"), receipt.reference],
              [t("appBillAmount"), `$${money(receipt.amountUsd)}`],
              [t("appBillLocalAmount"), `${money(receipt.amountEtb)} ETB`],
              [t("appBillTotalPaid"), `$${money(receipt.totalUsd)}`],
              [t("appReference"), receipt.receiptNumber],
              [
                t("appDate"),
                new Date(receipt.paidAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
              ],
            ] as [string, string][]
          ).map(([k, v]) => (
            <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 8 }}>
              <AText variant="small" color={c.muted}>
                {k}
              </AText>
              <AText variant="smallStrong" style={{ flexShrink: 1, textAlign: "right" }}>
                {v}
              </AText>
            </View>
          ))}
        </Card>
      </Screen>
    );
  }

  if (step === "otp" && verification) {
    return (
      <Screen
        edges={["top", "bottom"]}
        footer={
          <Button
            title={t("appBillPayAmount", { amount: money(verification.totalUSD) })}
            icon="lock-closed-outline"
            loading={paying}
            disabled={otp.length !== 6}
            onPress={pay}
          />
        }
      >
        <Header title={t("appBillConfirmPay")} onBack={back} />
        <AText variant="title">{t("appBillEnterCode")}</AText>
        <AText variant="body" color={c.sub} style={{ marginTop: 6 }}>
          {t("appBillCodeSms")}
        </AText>
        <Gap h={20} />
        <CodeInput value={otp} onChange={(v) => (setOtp(v), setOtpError(""))} error={!!otpError} />
        <Pressable disabled={wait > 0} onPress={resend} style={{ alignSelf: "center", padding: 10 }}>
          <AText variant="smallStrong" color={wait > 0 ? c.muted : c.purple}>
            {wait > 0 ? t("appResendIn", { s: wait }) : t("appResendCode")}
          </AText>
        </Pressable>
        {otpError ? <Banner tone="danger" icon="alert-circle-outline" text={otpError} /> : null}
        <Gap h={16} />
        <Card soft>
          <SummaryRows
            rows={[
              [t("appBillAccountName"), verification.customerName],
              [t("appBillTotalPaid"), `$${money(verification.totalUSD)}`],
              [t("appBillPaidFrom"), t("appAirxWallet")],
            ]}
          />
        </Card>
      </Screen>
    );
  }

  if (step === "details" && service) {
    return (
      <Screen
        edges={["top", "bottom"]}
        footer={
          verification ? (
            <Button title={t("appContinue")} iconRight="arrow-forward" onPress={toOtp} />
          ) : (
            <Button title={t("appBillCheck")} icon="search-outline" loading={verifying} onPress={verify} />
          )
        }
      >
        <Header title={catLabel(cat)} onBack={back} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 6 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: c.purpleSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name={ICONS[cat]} size={22} color={c.purple} />
          </View>
          <AText variant="small" color={c.sub} style={{ flex: 1 }}>
            {t(`appBillHelp_${cat.replace(/-/g, "_")}` as TKey)}
          </AText>
        </View>
        <Gap h={10} />
        <View style={{ gap: 14 }}>
          <SelectField
            label={t("appBillProvider")}
            value={provider}
            options={(PROVIDER_OPTIONS[cat] ?? [service.name]).map((p) => ({ value: p, label: p }))}
            onChange={(v) => (setProvider(v), reset())}
          />
          <Field
            label={t(`appBillRef_${cat.replace(/-/g, "_")}` as TKey)}
            value={reference}
            onChangeText={(v) => (setReference(v), reset(), setErrors((e) => ({ ...e, reference: "" })))}
            autoCapitalize="characters"
            autoCorrect={false}
            keyboardType={cat === "airtime" ? "phone-pad" : "default"}
            error={errors.reference || null}
          />
          {fields.map((f) =>
            f.type === "select" ? (
              <SelectField
                key={f.id}
                label={f.label}
                value={details[f.id] ?? ""}
                options={(f.options ?? []).map((o) => ({ value: o, label: o }))}
                onChange={(v) => (setDetails((d) => ({ ...d, [f.id]: v })), reset())}
                error={errors[f.id] || null}
              />
            ) : (
              <Field
                key={f.id}
                label={f.label}
                value={details[f.id] ?? ""}
                placeholder={f.placeholder}
                onChangeText={(v) => (setDetails((d) => ({ ...d, [f.id]: v })), reset())}
                error={errors[f.id] || null}
              />
            )
          )}
          <SelectField
            label={t("appBillRateFrom")}
            value={bank?.id ?? ""}
            options={eligibleBanks.map((b) => ({ value: b.id, label: b.name, sub: `$1 = ${money(b.rate, 2)} ${b.currency || "ETB"}` }))}
            onChange={(v) => (setBankId(v), reset())}
          />
          <Field
            label={t("appBillAmountUsd")}
            value={amount}
            onChangeText={(v) => (
              setAmount(v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1")),
              reset(),
              setErrors((e) => ({ ...e, amount: "" }))
            )}
            keyboardType="decimal-pad"
            hint={t("appBillRange", {
              min: Number(service.minAmountUSD).toFixed(0),
              max: Number(service.maxAmountUSD).toFixed(0),
              etb: money(etbEstimate),
            })}
            error={errors.amount || null}
          />
        </View>
        {verifyError ? (
          <>
            <Gap h={14} />
            <Banner tone="danger" icon="alert-circle-outline" text={verifyError} />
          </>
        ) : null}
        {verification ? (
          <>
            <Gap h={16} />
            <View style={{ borderRadius: 18, borderWidth: 1.5, borderColor: c.pinkLine, backgroundColor: c.pinkSoft, padding: 16 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <Ionicons name="checkmark-circle" size={20} color={c.pink} />
                <AText variant="smallStrong" style={{ flex: 1 }}>
                  {t("appBillFound")}
                </AText>
              </View>
              <SummaryRows
                rows={[
                  [t("appBillAccountName"), verification.customerName],
                  [t("appBillAmount"), `$${money(verification.amountUSD)}`],
                  [t("appBillLocalAmount"), `${money(verification.amountEtb)} ETB`],
                  [t("appRate"), `$1 = ${money(verification.rate, 2)} ETB`],
                  [t("appFee"), `$${money(verification.feeUsd)}`],
                  [t("appBillTotal"), `$${money(verification.totalUSD)}`],
                ]}
              />
              {verification.expiresAt ? (
                <AText variant="caption" color={c.muted} style={{ marginTop: 6 }}>
                  {t("appBillValidUntil", {
                    time: new Date(verification.expiresAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
                  })}
                </AText>
              ) : null}
            </View>
          </>
        ) : null}
      </Screen>
    );
  }

  // Step 1: choose what to pay.
  return (
    <Screen edges={["top", "bottom"]}>
      <Header title={t("appPayBills")} onBack={back} />
      <AText variant="title">{t("appBillHeadline")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 6 }}>
        {t("appBillIntro")}
      </AText>
      <Gap h={18} />
      {loading ? (
        <View style={{ paddingVertical: 40, alignItems: "center" }}>
          <ActivityIndicator color={c.purple} />
        </View>
      ) : initError ? (
        <View style={{ gap: 12 }}>
          <Banner tone="danger" icon="alert-circle-outline" text={initError} />
          <Button title={t("appKycCheckAgain")} variant="secondary" icon="refresh" onPress={load} />
        </View>
      ) : services.length === 0 ? (
        <Banner tone="purple" icon="information-circle-outline" text={t("appBillNone")} />
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {services.map((s) => {
            const cid = categoryOf(s);
            return (
              <Pressable
                key={s.id}
                accessibilityRole="button"
                onPress={() => pickService(s)}
                style={({ pressed }) => ({
                  width: "47.5%",
                  flexGrow: 1,
                  minHeight: 112,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: c.line,
                  backgroundColor: c.card,
                  padding: 14,
                  justifyContent: "space-between",
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: c.purpleSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name={ICONS[cid]} size={20} color={c.purple} />
                </View>
                <AText variant="smallStrong" numberOfLines={2} style={{ marginTop: 10 }}>
                  {catLabel(cid)}
                </AText>
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

function SummaryRows({ rows }: { rows: [string, string][] }) {
  return (
    <>
      {rows.map(([k, v], i) => (
        <DetailRow key={k} label={k} value={v} strong={i === rows.length - 1} spacing={5} />
      ))}
    </>
  );
}
