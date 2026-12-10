import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

const on = Platform.OS === "ios" || Platform.OS === "android";

/** Light tick for taps and selections. */
export const tap = () => {
  if (on) Haptics.selectionAsync().catch(() => {});
};
/** Success buzz (transfer sent, verified). */
export const success = () => {
  if (on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};
/** Error buzz (failed login, invalid code). */
export const warn = () => {
  if (on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
};
