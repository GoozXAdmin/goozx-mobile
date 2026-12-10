import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { AText } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { useT, type Language } from "@/lib/i18n";
import { tap } from "@/lib/haptics";

export const LANGUAGES: { value: Language; label: string; native: string }[] = [
  { value: "en", label: "English", native: "English" },
  { value: "am", label: "Amharic", native: "አማርኛ" },
  { value: "om", label: "Oromo", native: "Afaan Oromoo" },
];

/** Bottom sheet to pick a language. Also reused for any simple single choice list. */
export function ChoiceSheet<T extends string>({
  visible,
  title,
  options,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  options: { value: T; label: string; sub?: string }[];
  value: T;
  onPick: (v: T) => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [q, setQ] = useState("");
  const searchable = options.length > 12;
  const shown = searchable && q.trim() ? options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())) : options;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} onShow={() => setQ("")}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "web" ? undefined : "padding"}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: c.overlay }} />
        <View
          style={{
            backgroundColor: c.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 20),
            flexShrink: 1,
          }}
        >
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: c.line, marginBottom: 14 }} />
          <AText variant="h2" style={{ marginBottom: 8 }}>
            {title}
          </AText>
          {searchable ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                borderWidth: 1,
                borderColor: c.line,
                borderRadius: 12,
                paddingHorizontal: 12,
                minHeight: 46,
                marginBottom: 6,
              }}
            >
              <Ionicons name="search" size={18} color={c.muted} />
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder={t("appSearch")}
                placeholderTextColor={c.faint}
                style={{ flex: 1, color: c.ink, fontSize: 16, minHeight: 44 }}
              />
            </View>
          ) : null}
          <ScrollView style={{ maxHeight: height * 0.6, flexShrink: 1 }} keyboardShouldPersistTaps="handled">
            {shown.map((o) => {
              const on = o.value === value;
              return (
                <Pressable
                  key={o.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    tap();
                    onPick(o.value);
                    onClose();
                  }}
                  style={{
                    minHeight: 56,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: c.lineSoft,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <AText variant="bodyStrong">{o.label}</AText>
                    {o.sub ? (
                      <AText variant="caption" color={c.muted}>
                        {o.sub}
                      </AText>
                    ) : null}
                  </View>
                  {on ? (
                    <Ionicons name="checkmark-circle" size={22} color={c.purple} />
                  ) : (
                    <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: c.line }} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function LanguageSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { language, setLanguage, t } = useT();
  return (
    <ChoiceSheet
      visible={visible}
      title={t("appLanguage")}
      options={LANGUAGES.map((l) => ({ value: l.value, label: l.native, sub: l.label }))}
      value={language}
      onPick={setLanguage}
      onClose={onClose}
    />
  );
}
