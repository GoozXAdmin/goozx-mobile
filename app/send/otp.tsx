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
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (!transactionId) router.replace("/send");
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
      if (res.paymentGatewayUrl || res.checkoutUrl || res.nextStep === "payment_gateway") {
        router.push({ pathname: "/send/checkout", params: { transactionId } });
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

  const resend = async () => {
    if (cooldown > 0) return;
    setResending(true);
    setError("");
    setCode("");
    try {
      await resendTransactionOtp(transactionId, channel, session?.token);
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : ""));
    } finally {
      setResending(false);
    }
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
      </View>
    </Screen>
  );
}
