import { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AText, Banner, Button, Gap, Header, Screen } from "@/components/ui";
import { KycProgress, PhotoSlot, pickPhoto } from "@/components/kyc-ui";
import { useTheme } from "@/lib/theme";
import { useT, type TKey } from "@/lib/i18n";
import { governmentIdComplete, useKyc } from "@/lib/kyc";
import { documentTypes, getDocumentSideOptions, isGovernmentIdDocumentType } from "@/lib/web/onboarding-data";
import { success, tap, warn } from "@/lib/haptics";

// Driver's license first: it's the default and the most common ID in the US.
const ORDER = ["drivers_license", "passport", "national_id", "residence_permit", "other"];
const ID_TYPES = documentTypes
  .filter((d) => isGovernmentIdDocumentType(d.value))
  .sort((x, y) => ORDER.indexOf(x.value) - ORDER.indexOf(y.value));

export default function VerifyId() {
  const { c } = useTheme();
  const { t } = useT();
  const k = useKyc();
  const firstUploaded = k.documents.find((d) => isGovernmentIdDocumentType(String(d.document_type)))?.document_type;
  const [type, setType] = useState<string>(firstUploaded || "drivers_license");
  const [busySide, setBusySide] = useState("");
  const [message, setMessage] = useState("");
  const complete = governmentIdComplete(k.documents);

  const sides = getDocumentSideOptions(type).filter((s) => s.value !== "none");
  const docFor = (side: string) =>
    k.documents.find((d) => String(d.document_type) === type && String(d.document_side || "").toLowerCase() === side);

  const capture = async (side: string, source: "camera" | "library") => {
    setMessage("");
    const picked = await pickPhoto(source);
    if (picked === "denied") return setMessage(source === "camera" ? t("appKycCameraDenied") : t("appKycLibraryDenied"));
    if (!picked) return;
    setBusySide(side);
    const r = await k.uploadDocument(type, side, picked);
    setBusySide("");
    if (!r.ok) {
      warn();
      return setMessage(r.message?.startsWith("appKyc") ? t(r.message as TKey) : r.message || t("appKycSomethingWrong"));
    }
    success();
  };

  const remove = (id: string) => {
    const go = async () => {
      const r = await k.deleteDocument(id);
      if (!r.ok) setMessage(r.message || t("appKycSomethingWrong"));
    };
    if (Platform.OS === "web") return go();
    Alert.alert(t("appKycRemovePhoto"), undefined, [
      { text: t("appCancel"), style: "cancel" },
      { text: t("appRemove"), style: "destructive", onPress: go },
    ]);
  };

  const sideTitle = (v: string) => (type === "passport" ? t("appKycPassportPage") : v === "back" ? t("appKycBack") : t("appKycFront"));
  const sideHint = (v: string) =>
    type === "passport" ? t("appKycPassportHint") : v === "back" ? t("appKycBackHint") : t("appKycFrontHint");
  const others = k.documents.filter((d) => String(d.document_type) !== type);

  return (
    <Screen
      edges={["top", "bottom"]}
      footer={
        <Button title={t("appContinue")} iconRight="arrow-forward" disabled={!complete} onPress={() => router.replace("/verify/review")} />
      }
    >
      <Header title={t("appKycTitle")} />
      <KycProgress step={3} />
      <AText variant="title">{t("appKycIdTitle")}</AText>
      <AText variant="body" color={c.sub} style={{ marginTop: 6 }}>
        {t("appKycIdBody")}
      </AText>
      <Gap h={16} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {ID_TYPES.map((d) => {
          const on = d.value === type;
          return (
            <Pressable
              key={d.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                tap();
                setType(d.value);
                setMessage("");
              }}
              style={{
                paddingHorizontal: 14,
                minHeight: 40,
                justifyContent: "center",
                borderRadius: 999,
                borderWidth: on ? 1.5 : 1,
                borderColor: on ? c.purple : c.line,
                backgroundColor: on ? c.purpleSoft : c.card,
              }}
            >
              <AText variant="smallStrong" color={on ? c.purple : c.sub}>
                {t(`appKycDoc_${d.value}` as TKey)}
              </AText>
            </Pressable>
          );
        })}
      </ScrollView>
      <Gap h={16} />
      <View style={{ gap: 12 }}>
        {sides.map((s) => {
          const doc = docFor(s.value);
          return (
            <PhotoSlot
              key={s.value}
              title={sideTitle(s.value)}
              hint={sideHint(s.value)}
              uploaded={!!doc}
              uri={doc ? k.thumbs[doc.document_id] || k.thumbs[`${type}:${s.value}`] : undefined}
              busy={busySide === s.value}
              onPick={(src) => capture(s.value, src)}
              onRemove={doc ? () => remove(doc.document_id) : undefined}
            />
          );
        })}
      </View>
      {message ? (
        <>
          <Gap h={12} />
          <Banner tone="danger" icon="alert-circle-outline" text={message} />
        </>
      ) : null}
      <Gap h={16} />
      <View style={{ borderRadius: 16, backgroundColor: c.chip, padding: 14, gap: 8 }}>
        <AText variant="smallStrong">{t("appKycTipsTitle")}</AText>
        {(["appKycTip1", "appKycTip2", "appKycTip3"] as TKey[]).map((tip) => (
          <View key={tip} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
            <Ionicons name="checkmark-circle-outline" size={16} color={c.purple} style={{ marginTop: 1 }} />
            <AText variant="small" color={c.sub} style={{ flex: 1 }}>
              {t(tip)}
            </AText>
          </View>
        ))}
      </View>
      {others.length ? (
        <>
          <Gap h={16} />
          <AText variant="label" color={c.muted}>
            {t("appKycOtherUploads").toUpperCase()}
          </AText>
          <Gap h={8} />
          {others.map((d) => (
            <View
              key={d.document_id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                paddingVertical: 10,
                borderBottomWidth: 1,
                borderBottomColor: c.lineSoft,
              }}
            >
              <Ionicons name="document-text-outline" size={18} color={c.purple} />
              <AText variant="small" style={{ flex: 1 }} numberOfLines={1}>
                {t(`appKycDoc_${d.document_type}` as TKey)} · {String(d.document_side || "").replace("none", "") || d.file_name}
              </AText>
              <Pressable onPress={() => remove(d.document_id)} hitSlop={10}>
                <Ionicons name="trash-outline" size={18} color={c.muted} />
              </Pressable>
            </View>
          ))}
        </>
      ) : null}
    </Screen>
  );
}
