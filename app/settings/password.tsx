import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { AText, Banner, Button, Field, Gap, Header, Screen } from "@/components/ui";
import { PasswordRules } from "@/components/password-rules";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { changePassword } from "@/lib/web/api/customer";
import { errorMessage, validateNewPassword } from "@/lib/auth-flows";
import { success, warn } from "@/lib/haptics";

export default function ChangePassword() {
  const { c } = useTheme();
  const { t } = useT();
  const [current, setCurrent] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [errors, setErrors] = useState<{ newPassword?: string; confirmPassword?: string }>({});
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const save = async () => {
    const e = validateNewPassword(pw, pw2);
    setErrors(e);
    if (!current) return setError(t("appRequired"));
    if (Object.keys(e).length) return warn();
    setLoading(true);
    setError("");
    try {
      await changePassword({ currentPassword: current, newPassword: pw, confirmPassword: pw2 });
      success();
      setDone(true);
      setCurrent("");
      setPw("");
      setPw2("");
    } catch (err) {
      warn();
      setError(errorMessage(err, "Failed to change password"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={<Button title={done ? t("appDone") : t("appSavePassword")} loading={loading} onPress={done ? () => router.back() : save} />}
    >
      <Header title={t("appChangePassword")} />
      <Gap h={12} />
      {done ? <Banner tone="pink" icon="checkmark-circle-outline" text={t("appPasswordChanged")} /> : null}
      <Gap h={12} />
      <View style={{ gap: 14 }}>
        <Field label={t("appCurrentPassword")} value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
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
      <AText variant="caption" color={c.muted} style={{ marginTop: 12 }}>
        {t("appPasswordChangeNote")}
      </AText>
    </Screen>
  );
}
