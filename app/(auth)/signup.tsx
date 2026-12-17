import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { AText, Banner, Button, Field, Gap, Header, Screen } from "@/components/ui";
import { SelectField } from "@/components/kyc-ui";
import { CodeInput } from "@/components/code-input";
import { PasswordRules } from "@/components/password-rules";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { setFundingIntent, type FundingIntent } from "@/lib/kyc-status";
import { expectedPaymentMethods } from "@/lib/web/onboarding-data";
import {
  errorMessage,
  maskEmailOrPhone,
  normalizePhone,
  resendOtp,
  signup,
  validateSignup,
  verifyOtp,
  type SignupForm,
} from "@/lib/auth-flows";
import { success, warn } from "@/lib/haptics";

const EMPTY: SignupForm = { fullName: "", phoneNumber: "", email: "", password: "", confirmPassword: "" };

export default function Signup() {
  const { c } = useTheme();
  const { t } = useT();
  const [form, setForm] = useState<SignupForm>(EMPTY);
  const [intent, setIntent] = useState<FundingIntent | "">("");
  const [intentError, setIntentError] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof SignupForm, string>>>({});
  const [step, setStep] = useState<"form" | "code">("form");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const set = (k: keyof SignupForm) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async () => {
    const e = validateSignup(form);
    setErrors(e);
    const missingIntent = !intent;
    setIntentError(missingIntent ? t("appFundingIntentRequired") : "");
    if (Object.keys(e).length || missingIntent) return warn();
    setLoading(true);
    setError("");
    try {
      const res: any = await signup({
        fullName: form.fullName.trim(),
        phoneNumber: normalizePhone(form.phoneNumber),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      localStorage.setItem("signup_email_or_phone", form.email.trim());
      setFundingIntent(intent as FundingIntent);
      setDevCode(res?.otp ?? res?.data?.otp ?? null);
      setStep("code");
      setCooldown(45);
    } catch (err) {
      warn();
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    if (code.length !== 6) return;
    setLoading(true);
    setError("");
    try {
      await verifyOtp({ emailOrPhone: form.email.trim(), otp: code });
      success();
      router.replace({ pathname: "/(auth)/login", params: { verified: "1" } });
    } catch (err) {
      warn();
      setError(errorMessage(err, t("appCodeInvalid")));
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (cooldown > 0) return;
    try {
      await resendOtp({ emailOrPhone: form.email.trim() });
      setCooldown(45);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (step === "code") {
    return (
      <Screen
        edges={["top", "bottom"]}
        footer={<Button title={t("appVerifyContinue")} loading={loading} disabled={code.length !== 6} onPress={verify} />}
      >
        <Header onBack={() => setStep("form")} />
        <Gap h={20} />
        <AText variant="title">{t("appCheckEmail")}</AText>
        <AText variant="body" color={c.sub} style={{ marginTop: 8 }}>
          {t("appCodeSentTo", { to: maskEmailOrPhone(form.email.trim()) })}
        </AText>
        <Gap h={28} />
        <CodeInput value={code} onChange={setCode} error={!!error} />
        <Gap h={16} />
        {devCode ? <Banner tone="purple" text={t("appTestCode", { code: devCode })} /> : null}
        {error ? <Banner tone="danger" icon="alert-circle-outline" text={error} /> : null}
        <Pressable accessibilityRole="button" disabled={cooldown > 0} onPress={resend} style={{ paddingVertical: 14, alignSelf: "center" }}>
          <AText variant="smallStrong" color={cooldown > 0 ? c.muted : c.purple}>
            {cooldown > 0 ? t("appResendIn", { s: cooldown }) : t("appResendCode")}
          </AText>
        </Pressable>
      </Screen>
    );
  }

  return (
    <Screen edges={["top", "bottom"]}>
      <Header />
      <Gap h={12} />
      <AText variant="title">{t("appCreateAccount")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 8 }}>
        {t("appSignupSubtitle")}
      </AText>
      <Gap h={22} />
      <View style={{ gap: 14 }}>
        <Field
          label={t("appFullName")}
          value={form.fullName}
          onChangeText={set("fullName")}
          autoComplete="name"
          textContentType="name"
          placeholder="Abebe Kebede"
          error={errors.fullName}
        />
        <Field
          label={t("appPhone")}
          value={form.phoneNumber}
          onChangeText={(v) => set("phoneNumber")(v.replace(/(?!^\+)[^\d]/g, ""))}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          placeholder="+1 408 555 0142"
          error={errors.phoneNumber}
        />
        <Field
          label={t("appEmail")}
          value={form.email}
          onChangeText={set("email")}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          placeholder="you@example.com"
          error={errors.email}
        />
        <Field
          label={t("appPassword")}
          value={form.password}
          onChangeText={set("password")}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          error={errors.password}
        />
        <PasswordRules password={form.password} />
        <Field
          label={t("appConfirmPassword")}
          value={form.confirmPassword}
          onChangeText={set("confirmPassword")}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          error={errors.confirmPassword}
        />
        <SelectField<FundingIntent>
          label={t("appFundingIntentLabel")}
          value={intent}
          onChange={(v) => {
            setIntent(v);
            setIntentError("");
          }}
          placeholder={t("appFundingIntentLabel")}
          options={expectedPaymentMethods
            .filter((o) => o.value)
            .map((o) => ({
              value: o.value as FundingIntent,
              label:
                o.value === "debit_card"
                  ? t("appFundingDebit")
                  : o.value === "credit_card"
                    ? t("appFundingCredit")
                    : o.value === "ach"
                      ? t("appFundingAch")
                      : t("appFundingCash"),
            }))}
          error={intentError || null}
        />
        {intent === "cash" ? (
          <AText variant="caption" color={c.sub}>
            {t("appFundingIntentHint")}
          </AText>
        ) : null}
      </View>
      <Gap h={18} />
      {error ? (
        <>
          <Banner tone="danger" icon="alert-circle-outline" text={error} />
          <Gap h={12} />
        </>
      ) : null}
      <AText variant="caption" color={c.muted} align="center">
        {t("appTermsNotice")}
      </AText>
      <Gap h={12} />
      <Button title={t("appCreateAccount")} loading={loading} onPress={submit} />
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, paddingVertical: 16 }}>
        <AText variant="small" color={c.sub}>
          {t("appAlreadyHaveAccount")}
        </AText>
        <Pressable accessibilityRole="link" onPress={() => router.replace("/(auth)/login")}>
          <AText variant="smallStrong" color={c.mode === "dark" ? c.purpleDeep : c.purple}>
            {t("login")}
          </AText>
        </Pressable>
      </View>
    </Screen>
  );
}
