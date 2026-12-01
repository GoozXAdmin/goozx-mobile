import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { AText, Banner, Button, Field, Gap, Header, Screen, Segmented } from "@/components/ui";
import { DateField, KycProgress, SectionTitle, SelectField } from "@/components/kyc-ui";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { useKyc, type IdErrors } from "@/lib/kyc";
import {
  COUNTRIES,
  US_CITIES_BY_STATE,
  US_STATES,
  maxBirthdayISO,
  minBirthdayISO,
  monthlyVolumeOptions,
  sourceOfFundsOptions,
} from "@/lib/web/onboarding-data";
import { success, tap, warn } from "@/lib/haptics";

type IdType = "drivers_license" | "passport" | "national_id";
const COUNTRY_OPTIONS = COUNTRIES.map((x) => ({ value: x.code, label: x.name }));
const STATE_OPTIONS = US_STATES.map((x) => ({ value: x.code, label: x.name }));

export default function VerifyAbout() {
  const { c } = useTheme();
  const { t } = useT();
  const k = useKyc();
  const f = k.kycForm;
  const set = (patch: Partial<typeof f>) => k.setKycForm((cur) => ({ ...cur, ...patch }));
  const [idType, setIdType] = useState<IdType>(f.passport_number && !f.national_id ? "passport" : "drivers_license");
  const [errors, setErrors] = useState<IdErrors & { dob_extra?: string }>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const us = f.country_of_residence === "US";
  const err = (key: keyof IdErrors) => (errors[key] ? t(errors[key] as TKey) : null);
  const clear = (...keys: (keyof IdErrors)[]) =>
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k2]) => !keys.includes(k2 as any))));

  const idValue = idType === "passport" ? f.passport_number : f.national_id;
  const onIdValue = (v: string) => {
    clear("gov_id");
    if (idType === "passport") set({ passport_number: v.toUpperCase() });
    else set({ national_id: v.toUpperCase() });
  };
  const onIdType = (v: IdType) => {
    setIdType(v);
    set({ national_id: "", passport_number: "" });
    clear("gov_id");
  };
  const onSsn = (v: string) => {
    clear("ssn");
    const d = v.replace(/\D/g, "").slice(0, 9);
    set({ ssn: d.length > 5 ? `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d });
  };

  const save = async () => {
    setMessage("");
    // Date checks the website does with its date input's min and max.
    const dob = f.date_of_birth;
    let dobErr: string | undefined;
    if (dob === "invalid") dobErr = "appKycErrDobInvalid";
    else if (dob && (dob > maxBirthdayISO() || dob < minBirthdayISO())) dobErr = "appKycErrAge";
    if (dobErr) {
      warn();
      return setErrors({ date_of_birth: dobErr });
    }
    setBusy(true);
    const r = await k.saveIdentity();
    setBusy(false);
    if (!r.ok) {
      warn();
      if (r.errors) {
        setErrors(r.errors);
        return setMessage(t("appKycFixFields"));
      }
      return setMessage(r.message || t("appKycSomethingWrong"));
    }
    success();
    router.replace("/verify/address");
  };

  const cities = us && f.state_of_residence ? (US_CITIES_BY_STATE[f.state_of_residence] ?? []) : [];

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={<Button title={t("appSaveContinue")} iconRight="arrow-forward" loading={busy} onPress={save} />}
    >
      <Header title={t("appKycTitle")} />
      <KycProgress step={1} />
      <AText variant="title">{t("appKycAboutTitle")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 6 }}>
        {t("appKycAboutBody")}
      </AText>
      {message ? (
        <>
          <Gap h={14} />
          <Banner tone="danger" icon="alert-circle-outline" text={message} />
        </>
      ) : null}

      <SectionTitle hint={t("appKycAsOnId")}>{t("appKycYourName")}</SectionTitle>
      <View style={{ gap: 14 }}>
        <Field
          label={t("appKycFirstName")}
          value={f.first_name}
          onChangeText={(v) => (clear("first_name"), set({ first_name: v }))}
          autoComplete="given-name"
          error={err("first_name")}
        />
        <Field
          label={t("appKycMiddleName")}
          value={f.middle_name}
          onChangeText={(v) => (clear("middle_name"), set({ middle_name: v }))}
          autoComplete="additional-name"
          error={err("middle_name")}
        />
        <Field
          label={t("appKycLastName")}
          value={f.last_name}
          onChangeText={(v) => (clear("last_name"), set({ last_name: v }))}
          autoComplete="family-name"
          error={err("last_name")}
        />
        <DateField
          label={t("appKycDob")}
          value={f.date_of_birth}
          onChange={(v) => (clear("date_of_birth"), set({ date_of_birth: v }))}
          error={err("date_of_birth")}
        />
        <Field
          label={t("appPhone")}
          value={f.phone_number}
          onChangeText={(v) => set({ phone_number: v })}
          keyboardType="phone-pad"
          autoComplete="tel"
          placeholder="+1 202 555 0123"
        />
      </View>

      <SectionTitle>{t("appKycWhereLive")}</SectionTitle>
      <View style={{ gap: 14 }}>
        <SelectField
          label={t("appKycCountryResidence")}
          value={f.country_of_residence}
          options={COUNTRY_OPTIONS}
          onChange={(v) => (
            clear("country_of_residence", "state_of_residence", "city_of_residence"),
            set({ country_of_residence: v, state_of_residence: "", city_of_residence: "" })
          )}
          error={err("country_of_residence")}
        />
        {us ? (
          <SelectField
            label={t("appKycState")}
            value={f.state_of_residence}
            options={STATE_OPTIONS}
            onChange={(v) => (clear("state_of_residence", "city_of_residence"), set({ state_of_residence: v, city_of_residence: "" }))}
            error={err("state_of_residence")}
          />
        ) : (
          <Field
            label={t("appKycStateProvince")}
            value={f.state_of_residence}
            onChangeText={(v) => (clear("state_of_residence"), set({ state_of_residence: v }))}
            placeholder={t("appKycStatePlaceholder")}
            error={err("state_of_residence")}
          />
        )}
        <View>
          <Field
            label={t("appKycCity")}
            value={f.city_of_residence}
            onChangeText={(v) => (clear("city_of_residence"), set({ city_of_residence: v }))}
            autoComplete="postal-address-locality"
            editable={!us || !!f.state_of_residence}
            placeholder={us && !f.state_of_residence ? t("appKycPickStateFirst") : undefined}
            error={err("city_of_residence")}
          />
          {cities.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 8, paddingTop: 10 }}
            >
              {cities.map((city) => {
                const on = f.city_of_residence === city;
                return (
                  <Pressable
                    key={city}
                    onPress={() => (tap(), clear("city_of_residence"), set({ city_of_residence: city }))}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: on ? c.purple : c.line,
                      backgroundColor: on ? c.purpleSoft : c.card,
                    }}
                  >
                    <AText variant="smallStrong" color={on ? c.purple : c.sub}>
                      {city}
                    </AText>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
        <SelectField
          label={t("appKycNationality")}
          value={f.nationality}
          options={COUNTRY_OPTIONS}
          onChange={(v) => set({ nationality: v })}
        />
      </View>

      <SectionTitle hint={t("appKycIdHint")}>{t("appKycGovId")}</SectionTitle>
      <View style={{ gap: 14 }}>
        <Segmented
          options={[
            { value: "drivers_license", label: t("appKycDriversLicense") },
            { value: "passport", label: t("appKycPassport") },
            { value: "national_id", label: t("appKycNationalId") },
          ]}
          value={idType}
          onChange={onIdType}
        />
        <Field
          label={
            idType === "passport"
              ? t("appKycPassportNumber")
              : idType === "drivers_license"
                ? t("appKycLicenseNumber")
                : t("appKycIdNumber")
          }
          value={idValue}
          onChangeText={onIdValue}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder={t("appKycAsOnDocument")}
          error={err("gov_id")}
        />
        {us ? (
          <Field
            label={t("appKycSsn")}
            value={f.ssn}
            onChangeText={onSsn}
            keyboardType="number-pad"
            secureTextEntry
            placeholder="•••-••-••••"
            hint={t("appKycSsnHint")}
            error={err("ssn")}
          />
        ) : null}
      </View>

      <SectionTitle hint={t("appKycTransfersHint")}>{t("appKycAboutTransfers")}</SectionTitle>
      <View style={{ gap: 14 }}>
        <Field
          label={t("appKycOccupation")}
          value={f.occupation}
          onChangeText={(v) => (clear("occupation"), set({ occupation: v }))}
          placeholder={t("appKycOccupationPlaceholder")}
          error={err("occupation")}
        />
        <SelectField
          label={t("appKycSourceOfFunds")}
          value={f.source_of_funds}
          options={sourceOfFundsOptions.filter((o) => o.value).map((o) => ({ value: o.value, label: t(`appKycSof_${o.value}` as TKey) }))}
          onChange={(v) => (clear("source_of_funds"), set({ source_of_funds: v }))}
          error={err("source_of_funds")}
        />
        <SelectField
          label={t("appKycMonthlyVolume")}
          value={f.expected_monthly_volume}
          options={monthlyVolumeOptions.filter((o) => o.value).map((o) => ({ value: o.value, label: o.label.replace(" – ", " to ") }))}
          onChange={(v) => (clear("expected_monthly_volume"), set({ expected_monthly_volume: v }))}
          error={err("expected_monthly_volume")}
        />
        <Field
          label={t("appKycPurposeAccount")}
          value={f.purpose_of_relationship}
          onChangeText={(v) => (clear("purpose_of_relationship"), set({ purpose_of_relationship: v }))}
          error={err("purpose_of_relationship")}
        />
      </View>
    </Screen>
  );
}
