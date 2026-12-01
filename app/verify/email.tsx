import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Button, Gap, Header, Screen } from "@/components/ui";
import { CodeInput } from "@/components/code-input";
import { KycProgress } from "@/components/kyc-ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { useKyc } from "@/lib/kyc";
import { success, warn } from "@/lib/haptics";

export default function VerifyEmail() {
  const { c } = useTheme();
  const { t } = useT();
  const { user } = useAuth();
  const k = useKyc();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [devCode, setDevCode] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!wait) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const send = async () => {
    setError("");
    setBusy(true);
    const r = await k.sendEmailCode();
    setBusy(false);
    if (!r.ok) {
      warn();
      return setError(r.message || t("appKycSomethingWrong"));
    }
    if (r.already) return router.replace("/verify/about");
    setSent(true);
    setWait(45);
    if (r.devCode) setDevCode(r.devCode);
  };

  const verify = async () => {
    if (code.length < 6) return setError(t("appCodeInvalid"));
    setError("");
    setBusy(true);
    const r = await k.confirmEmailCode(code);
    setBusy(false);
    if (!r.ok) {
      warn();
      return setError(r.message || t("appCodeInvalid"));
    }
    success();
    router.replace("/verify/about");
  };

  const footer = k.done.email ? (
    <Button title={t("appContinue")} iconRight="arrow-forward" onPress={() => router.replace("/verify/about")} />
  ) : sent ? (
    <Button title={t("appVerifyContinue")} loading={busy} disabled={code.length < 6} onPress={verify} />
  ) : (
    <Button title={t("appKycSendCode")} icon="mail-outline" loading={busy} onPress={send} />
  );

  return (
    <Screen edges={["top", "bottom"]} footer={footer}>
      <Header title={t("appKycTitle")} />
      <KycProgress step={0} />
      <AText variant="title">{t("appKycEmailTitle")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 6 }}>
        {k.done.email ? t("appKycEmailDone") : sent ? t("appCodeSentTo", { to: user?.email ?? "" }) : t("appKycEmailBody")}
      </AText>
      <Gap h={18} />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: k.done.email ? c.pinkLine : c.line,
          backgroundColor: k.done.email ? c.pinkSoft : c.card,
          padding: 14,
        }}
      >
        <Ionicons name={k.done.email ? "checkmark-circle" : "mail-outline"} size={20} color={k.done.email ? c.pink : c.purple} />
        <AText variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
          {user?.email}
        </AText>
      </View>
      {sent && !k.done.email ? (
        <>
          <Gap h={20} />
          <CodeInput value={code} onChange={setCode} error={!!error} />
          <Pressable disabled={wait > 0 || busy} onPress={send} style={{ alignSelf: "center", padding: 10 }}>
            <AText variant="smallStrong" color={wait > 0 ? c.muted : c.purple}>
              {wait > 0 ? t("appResendIn", { s: wait }) : t("appResendCode")}
            </AText>
          </Pressable>
        </>
      ) : null}
      {devCode ? (
        <>
          <Gap h={6} />
          <Banner tone="purple" text={t("appTestCode", { code: devCode })} />
        </>
      ) : null}
      {error ? (
        <>
          <Gap h={10} />
          <Banner tone="danger" icon="alert-circle-outline" text={error} />
        </>
      ) : null}
    </Screen>
  );
}
