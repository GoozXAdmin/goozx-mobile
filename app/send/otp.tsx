import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AText, Banner, Button, Gap, Header, Screen, Segmented } from "@/components/ui";
import { CodeInput } from "@/components/code-input";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { confirmTransactionOtp, friendlyError, resendTransactionOtp, type OtpChannel } from "@/lib/send-flow";
import { maskEmailOrPhone } from "@/lib/auth-flows";
import { success, warn } from "@/lib/haptics";

const RESEND_SECONDS = 59;

export default function SendOtp() {
  const { c } = useTheme();
  const { t } = useT();
  const { session, user } = useAuth();
  const { transactionId } = useLocalSearchParams<{ transactionId: string }>();
  const [code, setCode] = useState("");
  const [channel, setChannel] = useState<OtpChannel>("sms");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  // Mock OTP path returns the generated code — show it so demo builds are usable.
  const [hintCode, setHintCode] = useState("");

  const sendCode = async (ch: OtpChannel) => {
    if (!transactionId) return;
    setResending(true);
    setError("");
    setCode("");
    try {
      const data = await resendTransactionOtp(transactionId, ch, session?.token);
      setHintCode(data?.code || "");
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : ""));
    } finally {
      setResending(false);
    }
  };

  useEffect(() => {
    if (!transactionId) router.replace("/send");
  }, [transactionId]);

  // Send the first code on mount — without it the confirm call has nothing to verify.
  useEffect(() => {
    const id = setTimeout(() => void sendCode("sms"), 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactionId]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  if (!transactionId) return null;

  const destination = channel === "email" ? user?.email : user?.phone;

  const verify = async () => {
    if (code.length !== 6) return;
    setBusy(true);
    setError("");
    try {
      const res = await confirmTransactionOtp(transactionId, code, session?.token);
      success();
      const method = res.paymentMethod || sessionStorage.getItem("remittance_payment_method");
      const isCard = method === "mastercard" || method === "visa" || method === "card";
      if (res.paymentGatewayUrl || res.checkoutUrl || res.nextStep === "payment_gateway") {
        // Card funding runs through MPGS hosted checkout (WebView) — no PAN in-app.
        router.push({ pathname: isCard ? "/send/mpgs-checkout" : "/send/checkout", params: { transactionId } });
      } else if (res.nextStep === "airx_wallet_checkout") {
        router.push({ pathname: "/send/checkout", params: { transactionId } });
      } else {
        router.replace({ pathname: "/send/success", params: { transactionId } });
      }
    } catch (e) {
      warn();
      setError(friendlyError(e instanceof Error ? e.message : ""));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const resend = () => {
    if (cooldown > 0) return;
    void sendCode(channel);
  };

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={<Button title={t("appOtpConfirm")} loading={busy} disabled={code.length !== 6} onPress={verify} />}
    >
      <Header onBack={() => router.back()} />
      <Gap h={20} />
      <AText variant="title">{t("appOtpTitle")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 8 }}>
        {t("appOtpSubtitle", { to: maskEmailOrPhone(destination ?? "") })}
      </AText>
      <Gap h={20} />
      <AText variant="smallStrong" color={c.sub}>
        {t("appOtpSendVia")}
      </AText>
      <Gap h={8} />
      <Segmented<OtpChannel>
        value={channel}
        onChange={setChannel}
        options={[
          { value: "sms", label: t("appOtpViaSms") },
          { value: "email", label: t("appOtpViaEmail") },
        ]}
      />
      <Gap h={28} />
      <CodeInput value={code} onChange={setCode} error={!!error} />
      <Gap h={16} />
      {error ? <Banner tone="danger" icon="alert-circle-outline" text={error} /> : null}
      <View style={{ alignItems: "center" }}>
        <Pressable accessibilityRole="button" disabled={cooldown > 0 || resending} onPress={resend} style={{ paddingVertical: 14 }}>
          <AText variant="smallStrong" color={cooldown > 0 ? c.muted : c.purple}>
            {resending ? "…" : cooldown > 0 ? t("appResendIn", { s: cooldown }) : t("appResendCode")}
          </AText>
        </Pressable>
        {hintCode ? (
          <AText variant="caption" color={c.muted}>
            {t("appOtpDemoCode", { code: hintCode })}
          </AText>
        ) : null}
      </View>
    </Screen>
  );
}
