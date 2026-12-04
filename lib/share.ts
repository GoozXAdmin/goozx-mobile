import { Platform, Share } from "react-native";
import * as Clipboard from "expo-clipboard";

/** Opens the phone's share sheet. Where sharing isn't available (some browsers), copies the text instead. */
export async function shareText(message: string): Promise<"shared" | "copied" | "cancelled"> {
  if (Platform.OS !== "web") {
    const r = await Share.share({ message });
    return r.action === Share.dismissedAction ? "cancelled" : "shared";
  }
  const nav: any = typeof navigator !== "undefined" ? navigator : null;
  if (nav?.share) {
    try {
      await nav.share({ text: message });
      return "shared";
    } catch (e: any) {
      if (e?.name === "AbortError") return "cancelled";
    }
  }
  await Clipboard.setStringAsync(message);
  return "copied";
}
