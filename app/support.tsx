import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { AText, Banner, Button, Card, Field, Gap, Header, ListRow, Screen, Segmented } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { supportApi } from "@/lib/web/support-api";
import { errorMessage } from "@/lib/auth-flows";
import { success } from "@/lib/haptics";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Category = "transaction" | "account" | "technical" | "other";

export default function Support() {
  const { c } = useTheme();
  const { t } = useT();
  const { user, isAuthenticated } = useAuth();
  const [category, setCategory] = useState<Category>("transaction");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState(user?.email ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ticket, setTicket] = useState<string | null>(null);

  const submit = async () => {
    if (subject.trim().length < 3 || message.trim().length < 10) return setError(t("appSupportValidation"));
    setLoading(true);
    setError("");
    try {
      const customerId = isAuthenticated && user?.id && UUID_PATTERN.test(String(user.id)) ? String(user.id) : undefined;
      const res = await supportApi.createContactTicket({
        customer_id: customerId,
        contact_name: user?.name || undefined,
        contact_email: email || undefined,
        subject: subject.trim(),
        category: category as any,
        priority: "medium",
        message: message.trim(),
        channel: "remittance_app",
        metadata: { app: "airx-mobile" },
      });
      success();
      setTicket((res as any)?.id ?? "");
      setSubject("");
      setMessage("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <Header title={t("support")} />
      <Gap h={8} />
      <AText variant="title">{t("appHowCanWeHelp")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 6 }}>
        {t("appSupportSubtitle")}
      </AText>
      <Gap h={16} />
      {ticket !== null ? (
        <>
          <Banner tone="pink" icon="checkmark-circle-outline" text={ticket ? t("appTicketSentId", { id: ticket }) : t("appTicketSent")} />
          <Gap h={14} />
        </>
      ) : null}
      <Segmented<Category>
        value={category}
        onChange={setCategory}
        options={[
          { value: "transaction", label: t("appTransfer") },
          { value: "account", label: t("appAccount") },
          { value: "other", label: t("appOther") },
        ]}
      />
      <Gap h={14} />
      <View style={{ gap: 14 }}>
        {!isAuthenticated ? (
          <Field label={t("appEmail")} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        ) : null}
        <Field label={t("appSubject")} value={subject} onChangeText={setSubject} placeholder={t("appSubjectPlaceholder")} />
        <Field
          label={t("appMessage")}
          value={message}
          onChangeText={setMessage}
          multiline
          numberOfLines={5}
          style={{ minHeight: 120, textAlignVertical: "top" }}
          placeholder={t("appMessagePlaceholder")}
        />
      </View>
      <Gap h={12} />
      {error ? (
        <>
          <Banner tone="danger" icon="alert-circle-outline" text={error} />
          <Gap h={12} />
        </>
      ) : null}
      <Button title={t("appSendMessage")} loading={loading} onPress={submit} />
      <Gap h={22} />
      <Card style={{ paddingVertical: 2 }}>
        <ListRow icon="document-text-outline" title={t("termsOfService")} onPress={() => router.push("/legal/terms")} />
        <ListRow icon="shield-outline" title={t("privacyPolicy")} onPress={() => router.push("/legal/privacy")} />
        <ListRow icon="ribbon-outline" title={t("appAmlPolicy")} onPress={() => router.push("/legal/aml")} last />
      </Card>
    </Screen>
  );
}
