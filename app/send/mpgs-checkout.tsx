import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Button, Gap, Header, Screen } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { createMpgsCheckoutSession, friendlyError, mpgsCheckoutLaunchUrl, mpgsResultFromUrl } from "@/lib/send-flow";
import { success, warn } from "@/lib/haptics";

/**
 * MPGS hosted checkout: the backend creates a gateway session, the WebView
 * loads checkout-launch which 302s to the Mastercard payment page (incl. 3DS
 * challenge). MPGS redirects back through /api/v1/payment/result, which
 * verifies + captures server-side and forwards to /transfer/success|failed —
 * we intercept that navigation to close the flow.
 */
export default function MpgsCheckout() {
  const { c } = useTheme();
  const { t } = useT();
  const { session, user } = useAuth();
  const { transactionId } = useLocalSearchParams<{ transactionId: string }>();
  const [launchUrl, setLaunchUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [finished, setFinished] = useState(false);
  const [webKey, setWebKey] = useState(0);

  const prepare = async () => {
    setLoading(true);
    setError("");
    try {
      await createMpgsCheckoutSession(session?.token, user?.email);
      const url = mpgsCheckoutLaunchUrl();
      if (!url) throw new Error("Missing checkout URL — please restart the send flow.");
      setLaunchUrl(url);
      setWebKey((k) => k + 1);
    } catch (e) {
      warn();
      setError(friendlyError(e instanceof Error ? e.message : ""));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!transactionId) {
      router.replace("/send");
      return;
    }
    const id = setTimeout(prepare, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactionId]);

  if (!transactionId) return null;

  const handleResult = (outcome: "success" | "failed") => {
    if (finished) return;
    setFinished(true);
    if (outcome === "success") {
      success();
      router.replace({ pathname: "/send/success", params: { transactionId } });
    } else {
      warn();
      setError(t("appPaymentFailed"));
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <Header title={t("appPayWithCard")} onBack={() => router.back()} />
      {loading ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12 }}>
          <ActivityIndicator size="large" color={c.purple} />
          <AText variant="caption" color={c.muted}>
            {t("appOpeningSecureCheckout")}
          </AText>
        </View>
      ) : launchUrl ? (
        <WebView
          key={webKey}
          source={{
            uri: launchUrl,
            headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
          }}
          originWhitelist={["*"]}
          javaScriptEnabled
          domStorageEnabled
          thirdPartyCookiesEnabled
          startInLoadingState
          renderLoading={() => (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <ActivityIndicator size="large" color={c.purple} />
            </View>
          )}
          onShouldStartLoadWithRequest={(req) => {
            const outcome = mpgsResultFromUrl(req.url);
            if (outcome) {
              handleResult(outcome);
              return false;
            }
            return true;
          }}
          onError={() => setError(t("appPaymentFailed"))}
        />
      ) : null}
      {error ? (
        <View style={{ paddingTop: 12 }}>
          <Banner tone="danger" icon="alert-circle-outline" text={error} />
          <Gap h={12} />
          <Button
            title={t("appTryAgain")}
            onPress={() => {
              setFinished(false);
              prepare();
            }}
          />
        </View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingTop: 8 }}>
          <Ionicons name="lock-closed" size={13} color={c.muted} />
          <AText variant="caption" color={c.muted}>
            {t("appSecurePayment")}
          </AText>
        </View>
      )}
    </Screen>
  );
}
