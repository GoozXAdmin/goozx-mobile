import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AText, Banner, Button, Field, Gap, Header, Logo, Screen } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { ApiError, errorMessage } from "@/lib/auth-flows";
import { getFundingIntent, intentNeedsKyc } from "@/lib/kyc-status";
import { success, warn } from "@/lib/haptics";
import { DEMO_MODE, DEMO_PASSWORD } from "@/lib/platform/demo-mode";

export default function Login() {
  const { c } = useTheme();
  const { t } = useT();
  const { login } = useAuth();
  const params = useLocalSearchParams<{ verified?: string; reset?: string }>();
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ emailOrPhone?: string; password?: string }>({});

  const submit = async () => {
    const fe: typeof fieldErrors = {};
    if (!emailOrPhone.trim()) fe.emailOrPhone = t("appRequired");
    if (!password) fe.password = t("appRequired");
    setFieldErrors(fe);
    if (Object.keys(fe).length) return;
    setLoading(true);
    setError("");
    try {
      const signedIn = await login(emailOrPhone, password);
      success();
      router.replace("/(tabs)/home");
      // Only cash-funded senders need airX KYC; card/ACH users verify per-transfer with an OTP.
      const kyc = String(signedIn?.kycStatus ?? "").toLowerCase();
      if ((kyc === "not_submitted" || kyc === "") && intentNeedsKyc(getFundingIntent())) router.push("/verify");
    } catch (e) {
      warn();
      if (e instanceof ApiError && (e.status === 401 || e.status === 400)) setError(t("appWrongCredentials"));
      else setError(errorMessage(e, t("appLoginFailed")));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <Header right={<Logo height={26} />} />
      <Gap h={20} />
      <AText variant="title">{t("appWelcomeBack")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 8 }}>
        {t("appLoginSubtitle")}
      </AText>
      {DEMO_MODE ? (
        <>
          <Gap h={12} />
          <Banner tone="pink" icon="flask-outline" text={t("appDemoAccounts", { password: DEMO_PASSWORD })} />
        </>
      ) : null}
      <Gap h={24} />
      {params.verified === "1" ? (
        <>
          <Banner tone="purple" icon="checkmark-circle-outline" text={t("appEmailVerified")} />
          <Gap h={14} />
        </>
      ) : null}
      {params.reset === "1" ? (
        <>
          <Banner tone="purple" icon="checkmark-circle-outline" text={t("appPasswordResetDone")} />
          <Gap h={14} />
        </>
      ) : null}
      <Field
        label={t("appEmailOrPhone")}
        value={emailOrPhone}
        onChangeText={(v) => {
          setEmailOrPhone(v);
          setFieldErrors((f) => ({ ...f, emailOrPhone: undefined }));
        }}
        autoCapitalize="none"
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        placeholder="you@example.com"
        error={fieldErrors.emailOrPhone}
        returnKeyType="next"
      />
      <Gap h={14} />
      <Field
        label={t("appPassword")}
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setFieldErrors((f) => ({ ...f, password: undefined }));
        }}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        error={fieldErrors.password}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push("/(auth)/forgot")}
        style={{ alignSelf: "flex-end", paddingVertical: 12 }}
      >
        <AText variant="smallStrong" color={c.mode === "dark" ? c.purpleDeep : c.purple}>
          {t("appForgotPassword")}
        </AText>
      </Pressable>
      {error ? (
        <>
          <Banner tone="danger" icon="alert-circle-outline" text={error} />
          <Gap h={12} />
        </>
      ) : null}
      <Button title={t("login")} loading={loading} onPress={submit} />
      <View style={{ flex: 1, minHeight: 24 }} />
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, paddingBottom: 8 }}>
        <AText variant="small" color={c.sub}>
          {t("appNewToAirx")}
        </AText>
        <Pressable accessibilityRole="link" onPress={() => router.replace("/(auth)/signup")}>
          <AText variant="smallStrong" color={c.mode === "dark" ? c.purpleDeep : c.purple}>
            {t("appCreateAccount")}
          </AText>
        </Pressable>
      </View>
    </Screen>
  );
}
