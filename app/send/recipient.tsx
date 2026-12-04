import { useState } from "react";
import { Image, Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Avatar, Banner, Button, Field, Gap, Header, Screen, Toggle, money, shadow } from "@/components/ui";
import { SendSteps } from "@/components/send-steps";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { bankLogo } from "@/lib/banks";
import { confirmRecipient, getSelectedBank, savedRecipientsFor, validateRecipient, type ValidatedRecipient } from "@/lib/send-flow";
import { success, tap, warn } from "@/lib/haptics";
import { DEMO_MODE, DEMO_RECIPIENTS } from "@/lib/platform/demo-mode";
import { useOnMount } from "@/lib/hooks";

export default function Recipient() {
  const { c } = useTheme();
  const { t } = useT();
  const bank = getSelectedBank();
  const breakdown = JSON.parse(sessionStorage.getItem("remittance_breakdown") || "null");
  const amount = sessionStorage.getItem("remittance_send_amount") || "0";
  const [account, setAccount] = useState(() => sessionStorage.getItem("airx_prefill_account") || "");
  const [validated, setValidated] = useState<ValidatedRecipient | null>(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [remember, setRemember] = useState(true);
  const saved = bank ? savedRecipientsFor(bank) : [];

  useOnMount(() => {
    if (!bank || !breakdown) router.replace("/send");
    sessionStorage.removeItem("airx_prefill_account");
  });

  if (!bank) return null;
  const isWallet = bank.type === "mobile_wallet";
  const logo = bankLogo(bank.code, bank.logo);
  const total = (breakdown?.convertedAmount ?? 0) + (breakdown?.giftAmount ?? 0);

  const verify = async () => {
    setChecking(true);
    setError("");
    setValidated(null);
    const res = await validateRecipient(bank, account);
    setChecking(false);
    if (res.data) {
      success();
      setValidated(res.data);
    } else {
      warn();
      setError(res.message ?? t((res.errorKey ?? "recipientUnableVerify") as TKey));
    }
  };

  const pickSaved = (s: (typeof saved)[number]) => {
    tap();
    setAccount(s.accountNumber);
    setError("");
    setValidated({
      accountHolderName: s.accountHolderName,
      accountNumber: s.accountNumber,
      bankName: s.bankName,
      bankCode: s.bankCode,
      type: bank.type,
      mastercardEnabled: bank.mastercardEnabled !== false,
    });
  };

  const next = () => {
    if (!validated) return;
    confirmRecipient(validated, remember);
    router.push("/send/review");
  };

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={
        validated ? (
          <Button title={t("recipientContinue")} iconRight="arrow-forward" onPress={next} />
        ) : (
          <Button
            title={checking ? t("recipientVerifying") : t("recipientVerifyAccount")}
            loading={checking}
            disabled={!account.trim()}
            onPress={verify}
          />
        )
      }
    >
      <Header title={t("recipientPageTitle")} step="3 / 4" />
      <SendSteps step={2} />
      <Gap h={4} />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 12,
          borderRadius: 14,
          borderWidth: 1.5,
          borderStyle: "dashed",
          borderColor: c.routeBase,
        }}
      >
        {logo ? (
          <Image source={logo} style={{ width: 36, height: 36 }} resizeMode="contain" />
        ) : (
          <Ionicons name="wallet-outline" size={26} color={c.purple} />
        )}
        <AText variant="smallStrong" color={c.sub} style={{ flex: 1 }} numberOfLines={1}>
          ${money(Number(amount))} → {bank.shortName || bank.name}
        </AText>
        <AText variant="bodyStrong">{money(total)} ETB</AText>
      </View>

      {saved.length ? (
        <>
          <Gap h={18} />
          <AText variant="label" color={c.sub}>
            {t("appSendAgain")}
          </AText>
          <Gap h={8} />
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {saved.map((s) => {
              const on = validated?.accountNumber === s.accountNumber;
              return (
                <Pressable
                  key={s.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={s.accountHolderName}
                  onPress={() => pickSaved(s)}
                  style={{
                    width: 76,
                    paddingVertical: 10,
                    borderRadius: 14,
                    borderWidth: on ? 2 : 1,
                    borderColor: on ? c.purple : c.line,
                    backgroundColor: on ? c.purpleSoft : c.card,
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Avatar name={s.accountHolderName} size={36} tone={on ? "solid" : "soft"} />
                  <AText variant="caption" weight="semibold" numberOfLines={1} style={{ maxWidth: 64 }}>
                    {s.accountHolderName.split(" ")[0]}
                  </AText>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      <Gap h={18} />
      <Field
        label={isWallet ? t("sendBankEnterPhone").replace("...", "") : t("recipientAccountNumberPhone")}
        value={account}
        onChangeText={(v) => {
          setAccount(v.replace(/[^\d+]/g, ""));
          setValidated(null);
          setError("");
        }}
        keyboardType="number-pad"
        placeholder={isWallet ? "09..." : t("recipientAccountPlaceholder")}
        error={error || undefined}
        ok={!!validated}
        hint={isWallet ? t("recipientPhoneHelper") : undefined}
        style={{ letterSpacing: 1, fontSize: 18 }}
        returnKeyType="done"
        onSubmitEditing={() => !validated && account && verify()}
      />
      {DEMO_MODE && !validated ? (
        <>
          <Gap h={10} />
          <Banner
            tone="pink"
            icon="flask-outline"
            text={t("appDemoRecipients", {
              list: Object.entries(DEMO_RECIPIENTS)
                .map(([n, name]) => `${n} (${name})`)
                .join(", "),
            })}
          />
        </>
      ) : null}

      {validated ? (
        <>
          <Gap h={14} />
          <View
            accessibilityLiveRegion="polite"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 14,
              borderRadius: 14,
              backgroundColor: c.pinkSoft,
              borderWidth: 1,
              borderColor: c.pinkLine,
              ...shadow(c, 12),
            }}
          >
            <View
              style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.pink, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name="checkmark" size={20} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <AText variant="bodyStrong" style={{ fontSize: 16 }}>
                {validated.accountHolderName}
              </AText>
              <AText variant="caption" weight="semibold" color={c.pinkText}>
                {t("appNameConfirmedBy", { bank: validated.bankName })}
              </AText>
            </View>
          </View>
          <Gap h={6} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 }}>
            <AText variant="bodyStrong" style={{ flex: 1, fontSize: 15 }}>
              {t("appSaveRecipient", { name: validated.accountHolderName.split(" ")[0] })}
            </AText>
            <Toggle value={remember} onChange={setRemember} label={t("appSaveRecipient", { name: "" })} />
          </View>
        </>
      ) : null}
      {error ? (
        <>
          <Gap h={10} />
          <Banner tone="danger" icon="alert-circle-outline" text={t("recipientVerificationFailed")} />
        </>
      ) : null}
      <Gap h={14} />
      <AText variant="caption" color={c.muted}>
        {t("sendBankLookupNotice")}
      </AText>
    </Screen>
  );
}
