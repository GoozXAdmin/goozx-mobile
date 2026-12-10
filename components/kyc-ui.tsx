import { useState, type ReactNode } from "react";
import { ActivityIndicator, Image, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { AText, Field } from "@/components/ui";
import { ChoiceSheet } from "@/components/language-sheet";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { tap } from "@/lib/haptics";
import type { PickedFile } from "@/lib/kyc";

const STEPS = ["appKycStepEmail", "appKycStepAbout", "appKycStepAddress", "appKycStepId", "appKycStepReview"] as const;

/** Five short segments; done ones are purple, the current one pink. */
export function KycProgress({ step }: { step: number }) {
  const { c } = useTheme();
  const { t } = useT();
  return (
    <View
      accessibilityLabel={`${t("appStep")} ${step + 1} / ${STEPS.length}: ${t(STEPS[step])}`}
      style={{ marginTop: 4, marginBottom: 14 }}
    >
      <View style={{ flexDirection: "row", gap: 6 }}>
        {STEPS.map((_, i) => (
          <View
            key={i}
            style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? c.purple : i === step ? c.pink : c.routeBase }}
          />
        ))}
      </View>
      <AText variant="caption" weight="bold" color={c.muted} style={{ marginTop: 8 }}>
        {t("appStep")} {step + 1} / {STEPS.length} · {t(STEPS[step])}
      </AText>
    </View>
  );
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ marginTop: 22, marginBottom: 12 }}>
      <AText variant="bodyStrong">{children}</AText>
      {hint ? (
        <AText variant="caption" color={c.muted} style={{ marginTop: 3 }}>
          {hint}
        </AText>
      ) : null}
    </View>
  );
}

/** A field that opens a bottom sheet of options. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder,
  error,
}: {
  label: string;
  value: T | "";
  options: { value: T; label: string; sub?: string }[];
  onChange: (v: T) => void;
  placeholder?: string;
  error?: string | null;
}) {
  const { c } = useTheme();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  return (
    <View style={{ gap: 7 }}>
      <AText variant="smallStrong" color={c.sub}>
        {label}
      </AText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? placeholder ?? ""}`}
        onPress={() => {
          tap();
          setOpen(true);
        }}
        style={{
          minHeight: 54,
          borderRadius: 14,
          borderWidth: error ? 1.5 : 1,
          borderColor: error ? c.danger : current ? c.line : c.line,
          backgroundColor: c.card,
          paddingHorizontal: 14,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <AText variant="body" color={current ? c.ink : c.faint} numberOfLines={1} style={{ flex: 1 }}>
          {current?.label ?? placeholder ?? t("appKycChoose")}
        </AText>
        <Ionicons name="chevron-down" size={18} color={c.muted} />
      </Pressable>
      {error ? (
        <AText variant="caption" color={c.danger}>
          {error}
        </AText>
      ) : null}
      <ChoiceSheet visible={open} title={label} options={options} value={value as T} onPick={onChange} onClose={() => setOpen(false)} />
    </View>
  );
}

/** Date typed as MM/DD/YYYY (how US forms read), stored as YYYY-MM-DD like the website. */
export function DateField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  error?: string | null;
}) {
  const toDisplay = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}` : "");
  const [text, setText] = useState(() => toDisplay(value));
  const onText = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 8);
    const shown = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
    setText(shown);
    if (d.length === 8) {
      const iso = `${d.slice(4)}-${d.slice(0, 2)}-${d.slice(2, 4)}`;
      const dt = new Date(`${iso}T12:00:00`);
      onChange(!Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === iso ? iso : "invalid");
    } else onChange("");
  };
  return (
    <Field
      label={label}
      value={text}
      onChangeText={onText}
      keyboardType="number-pad"
      placeholder="MM/DD/YYYY"
      autoComplete="birthdate-full"
      error={error}
      maxLength={10}
    />
  );
}

/** Opens the camera or the photo library and returns a file ready to upload. */
export async function pickPhoto(source: "camera" | "library"): Promise<PickedFile | null | "denied"> {
  const perm =
    source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return "denied";
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.7, allowsEditing: false, exif: false };
  const r = source === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const type = a.mimeType || "image/jpeg";
  const ext = type.includes("png") ? "png" : "jpg";
  return { uri: a.uri, name: a.fileName || `id-${Date.now()}.${ext}`, type, size: a.fileSize, file: (a as any).file };
}

/** One side of an ID: shows the photo once uploaded, otherwise camera and library buttons. */
export function PhotoSlot({
  title,
  hint,
  uri,
  uploaded,
  busy,
  onPick,
  onRemove,
}: {
  title: string;
  hint: string;
  uri?: string;
  uploaded: boolean;
  busy: boolean;
  onPick: (source: "camera" | "library") => void;
  onRemove?: () => void;
}) {
  const { c } = useTheme();
  const { t } = useT();
  return (
    <View
      style={{
        borderRadius: 18,
        borderWidth: uploaded ? 1.5 : 1,
        borderStyle: uploaded ? "solid" : "dashed",
        borderColor: uploaded ? c.pinkLine : c.routeBase,
        backgroundColor: uploaded ? c.pinkSoft : c.card,
        padding: 14,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            backgroundColor: uploaded ? c.pink : c.purpleSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={uploaded ? "checkmark" : "card-outline"} size={18} color={uploaded ? "#FFFFFF" : c.purple} />
        </View>
        <View style={{ flex: 1 }}>
          <AText variant="bodyStrong">{title}</AText>
          <AText variant="caption" color={uploaded ? c.pinkText : c.muted}>
            {uploaded ? t("appKycUploaded") : hint}
          </AText>
        </View>
        {uploaded && onRemove ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t("appRemove")} onPress={onRemove} hitSlop={10} style={{ padding: 6 }}>
            <Ionicons name="trash-outline" size={20} color={c.muted} />
          </Pressable>
        ) : null}
      </View>
      {uri ? (
        // Rounded corners on the box, not the Image, so Android always draws the photo.
        <View style={{ width: "100%", aspectRatio: 1.58, borderRadius: 12, overflow: "hidden", backgroundColor: c.chip }}>
          <Image source={{ uri }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
        </View>
      ) : null}
      {busy ? (
        <View style={{ minHeight: 48, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 }}>
          <ActivityIndicator color={c.purple} />
          <AText variant="smallStrong" color={c.purple}>
            {t("appKycUploading")}
          </AText>
        </View>
      ) : !uploaded ? (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <SlotButton icon="camera-outline" label={t("appKycTakePhoto")} primary onPress={() => onPick("camera")} />
          <SlotButton icon="images-outline" label={t("appKycFromLibrary")} onPress={() => onPick("library")} />
        </View>
      ) : null}
    </View>
  );
}

function SlotButton({ icon, label, onPress, primary }: { icon: any; label: string; onPress: () => void; primary?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 48,
        borderRadius: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: primary ? c.purple : c.chip,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name={icon} size={18} color={primary ? "#FFFFFF" : c.purple} />
      <AText variant="smallStrong" color={primary ? "#FFFFFF" : c.purple}>
        {label}
      </AText>
    </Pressable>
  );
}
