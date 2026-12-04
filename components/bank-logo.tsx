import { Image, View } from "react-native";
import { AText } from "@/components/ui";
import { useTheme } from "@/lib/theme";
import { bankLogo, monogram } from "@/lib/banks";

/**
 * Bank logo in a rounded white tile. The rounding and border sit on the outer box, not on the
 * Image itself: Android can draw an Image blank when it carries its own border radius and border.
 */
export function BankLogo({
  code,
  logoPath,
  name,
  size = 44,
  radius = 12,
  selected,
}: {
  code?: string;
  logoPath?: string;
  name: string;
  size?: number;
  radius?: number;
  selected?: boolean;
}) {
  const { c } = useTheme();
  const src = bankLogo(code, logoPath);
  if (!src) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: selected ? c.purple : c.chip,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <AText variant="smallStrong" color={selected ? "#FFFFFF" : c.ink}>
          {monogram(name)}
        </AText>
      </View>
    );
  }
  const inner = Math.round(size * 0.84);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        borderWidth: 1,
        borderColor: c.lineSoft,
        backgroundColor: "#FFFFFF",
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Image source={src} style={{ width: inner, height: inner }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}
