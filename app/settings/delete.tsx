import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Button, Field, Gap, Header, Screen } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { deleteAccount } from "@/lib/web/api/customer";
import { errorMessage } from "@/lib/auth-flows";
import { warn } from "@/lib/haptics";

/** In-app account deletion (required by Apple). Same call as the website's settings page. */
export default function DeleteAccount() {
  const { c } = useTheme();
  const { t } = useT();
  const { logout } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const remove = async () => {
    if (!password.trim()) return setError("Please enter your password to confirm");
    setLoading(true);
    setError("");
    try {
      await deleteAccount(password);
      logout();
      router.replace("/welcome");
    } catch (e) {
      warn();
      setError(errorMessage(e, "Failed to delete account. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={["top", "bottom"]} footer={<Button title={t("appDeleteForever")} variant="danger" loading={loading} onPress={remove} />}>
      <Header title={t("appDeleteAccount")} />
      <Gap h={16} />
      <View
        style={{ width: 60, height: 60, borderRadius: 18, backgroundColor: c.dangerSoft, alignItems: "center", justifyContent: "center" }}
      >
        <Ionicons name="trash-outline" size={28} color={c.danger} />
      </View>
      <Gap h={14} />
      <AText variant="title">{t("appDeleteTitle")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 8 }}>
        {t("appDeleteBody")}
      </AText>
      <Gap h={20} />
      <Field
        label={t("appConfirmWithPassword")}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
      />
      <Gap h={12} />
      {error ? <Banner tone="danger" icon="alert-circle-outline" text={error} /> : null}
    </Screen>
  );
}
