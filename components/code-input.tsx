import { useRef } from "react";
import { Pressable, TextInput, View } from "react-native";
import { AText } from "@/components/ui";
import { useTheme } from "@/lib/theme";

/** Six-box one-time code input with paste and autofill support. */
export function CodeInput({
  value,
  onChange,
  error,
  length = 6,
}: {
  value: string;
  onChange: (v: string) => void;
  error?: boolean;
  length?: number;
}) {
  const { c } = useTheme();
  const ref = useRef<any>(null);
  const digits = value.split("");
  return (
    <Pressable
      accessibilityLabel="Verification code"
      onPress={() => ref.current?.focus()}
      style={{ flexDirection: "row", gap: 8, justifyContent: "space-between" }}
    >
      {Array.from({ length }).map((_, i) => {
        const active = i === Math.min(value.length, length - 1);
        return (
          <View
            key={i}
            style={{
              flex: 1,
              maxWidth: 54,
              height: 58,
              borderRadius: 12,
              borderWidth: active ? 1.5 : 1,
              borderColor: error ? c.danger : active ? c.purple : c.line,
              backgroundColor: c.card,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AText variant="title" style={{ fontSize: 24 }}>
              {digits[i] ?? ""}
            </AText>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus
        style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}
        accessibilityLabel="Verification code"
      />
    </Pressable>
  );
}
