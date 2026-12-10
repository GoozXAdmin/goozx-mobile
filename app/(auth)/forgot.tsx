import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { AText, Banner, Button, Field, Gap, Header, Screen } from "@/components/ui";
import { CodeInput } from "@/components/code-input";
import { PasswordRules } from "@/components/password-rules";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { errorMessage, forgotPassword, maskEmailOrPhone, resetPassword, validateNewPassword } from "@/lib/auth-flows";
import { success, warn } from "@/lib/haptics";

export default function Forgot() {
  const { c } = useTheme();
  const { t } = useT();
  const [step, setStep] = useState<"email" | "reset">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [errors, setErrors] = useState<{ newPassword?: string; confirmPassword?: string }>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const sendCode = async () => {
    if (!email.trim()) return setError(t("appRequired"));
    setLoading(true);
    setError("");
    try {
      const res: any = await forgotPassword({ emailOrPhone: email.trim() });
      setDevCode(res?.devOtp ?? null);
      setStep("reset");
    } catch (e) {
      warn();
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const reset = async () => {
    const e = validateNewPassword(pw, pw2);
    setErrors(e);
    if (Object.keys(e).length || code.length !== 6) return warn();
    setLoading(true);
    setError("");
    try {
      // Same as the website: the 6-digit code is sent as the reset token with the new password.
      await resetPassword({ emailOrPhone: email.trim(), resetSessionToken: code, newPassword: pw, confirmPassword: pw2 } as any);
      success();
      router.replace({ pathname: "/(auth)/login", params: { reset: "1" } });
    } catch (err) {
      warn();
      setError(errorMessage(err, t("appCodeInvalid")));
    } finally {
      setLoading(false);
    }
  };

  if (step === "email") {
    return (
      <Screen edges={["top", "bottom"]} footer={<Button title={t("appSendResetCode")} loading={loading} onPress={sendCode} />}>
        <Header />
        <Gap h={20} />
        <AText variant="title">{t("appResetPassword")}</AText>
        <AText variant="body" color={c.sub} style={{ marginTop: 8 }}>
          {t("appResetSubtitle")}
        </AText>
        <Gap h={24} />
        <Field
          label={t("appEmail")}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          placeholder="you@example.com"
        />
        <Gap h={12} />
        {error ? <Banner tone="danger" icon="alert-circle-outline" text={error} /> : null}
      </Screen>
    );
  }

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={<Button title={t("appSetNewPassword")} loading={loading} disabled={code.length !== 6} onPress={reset} />}
    >
      <Header onBack={() => setStep("email")} />
      <Gap h={20} />
      <AText variant="title">{t("appEnterCode")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 8 }}>
        {t("appCodeSentTo", { to: maskEmailOrPhone(email.trim()) })}
      </AText>
      <Gap h={22} />
      <CodeInput value={code} onChange={setCode} />
      <Gap h={12} />
      {devCode ? <Banner tone="purple" text={t("appTestCode", { code: devCode })} /> : null}
      <Gap h={12} />
      <View style={{ gap: 14 }}>
        <Field
          label={t("appNewPassword")}
          value={pw}
          onChangeText={setPw}
          secureTextEntry
          autoComplete="new-password"
          error={errors.newPassword}
        />
        <PasswordRules password={pw} />
        <Field
          label={t("appConfirmPassword")}
          value={pw2}
          onChangeText={setPw2}
          secureTextEntry
          autoComplete="new-password"
          error={errors.confirmPassword}
        />
      </View>
      <Gap h={12} />
      {error ? <Banner tone="danger" icon="alert-circle-outline" text={error} /> : null}
    </Screen>
  );
}
