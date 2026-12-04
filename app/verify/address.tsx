import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { AText, Banner, Button, Field, Gap, Header, Screen } from "@/components/ui";
import { KycProgress, SelectField } from "@/components/kyc-ui";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useKyc } from "@/lib/kyc";
import { COUNTRIES, US_STATES } from "@/lib/web/onboarding-data";
import { success, warn } from "@/lib/haptics";

const COUNTRY_OPTIONS = COUNTRIES.map((x) => ({ value: x.code, label: x.name }));
const STATE_OPTIONS = US_STATES.map((x) => ({ value: x.code, label: x.name }));

export default function VerifyAddress() {
  const { c } = useTheme();
  const { t } = useT();
  const k = useKyc();
  const a = k.addressForm;
  const set = (patch: Partial<typeof a>) => k.setAddressForm((cur) => ({ ...cur, ...patch }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const us = a.country === "US";

  const save = async () => {
    setMessage("");
    // The website marks these inputs as required.
    const e: Record<string, string> = {};
    if (!a.line1.trim()) e.line1 = t("appKycErrStreet");
    if (!a.city.trim()) e.city = t("appKycErrCity");
    if (!a.state.trim()) e.state = t("appKycErrState");
    if (!a.postal_code.trim()) e.postal_code = t("appKycErrZip");
    setErrors(e);
    if (Object.keys(e).length) return warn();
    setBusy(true);
    const r = await k.saveAddress();
    setBusy(false);
    if (!r.ok) {
      warn();
      return setMessage(r.message || t("appKycSomethingWrong"));
    }
    success();
    router.replace("/verify/id");
  };

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={<Button title={t("appSaveContinue")} iconRight="arrow-forward" loading={busy} onPress={save} />}
    >
      <Header title={t("appKycTitle")} />
      <KycProgress step={2} />
      <AText variant="title">{t("appKycAddressTitle")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 6 }}>
        {t("appKycAddressBody")}
      </AText>
      {message ? (
        <>
          <Gap h={14} />
          <Banner tone="danger" icon="alert-circle-outline" text={message} />
        </>
      ) : null}
      <Gap h={18} />
      <View style={{ gap: 14 }}>
        <SelectField
          label={t("appKycCountry")}
          value={a.country}
          options={COUNTRY_OPTIONS}
          onChange={(v) => set({ country: v, state: "" })}
        />
        <Field
          label={t("appKycStreet")}
          value={a.line1}
          onChangeText={(v) => set({ line1: v })}
          placeholder="123 Main Street"
          autoComplete="address-line1"
          error={errors.line1}
        />
        <Field
          label={t("appKycApt")}
          value={a.line2}
          onChangeText={(v) => set({ line2: v })}
          placeholder={t("appKycOptional")}
          autoComplete="address-line2"
        />
        <Field
          label={t("appKycCity")}
          value={a.city}
          onChangeText={(v) => set({ city: v })}
          autoComplete="postal-address-locality"
          error={errors.city}
        />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1.2 }}>
            {us ? (
              <SelectField
                label={t("appKycState")}
                value={a.state}
                options={STATE_OPTIONS}
                onChange={(v) => set({ state: v })}
                error={errors.state}
              />
            ) : (
              <Field label={t("appKycStateProvince")} value={a.state} onChangeText={(v) => set({ state: v })} error={errors.state} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label={us ? t("appKycZip") : t("appKycPostal")}
              value={a.postal_code}
              onChangeText={(v) => set({ postal_code: us ? v.replace(/[^\d-]/g, "").slice(0, 10) : v })}
              keyboardType={us ? "number-pad" : "default"}
              autoComplete="postal-code"
              error={errors.postal_code}
            />
          </View>
        </View>
      </View>
    </Screen>
  );
}
