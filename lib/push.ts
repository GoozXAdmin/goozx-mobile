/**
 * Push notifications.
 * The app asks permission and remembers the choice. Sending pushes needs two small backend
 * additions (an endpoint to register this phone's token, and using it when a transfer completes),
 * so registerDeviceToken() is a no-op until that endpoint exists.
 *
 * expo-notifications is loaded only when needed and never inside Expo Go, which no longer
 * includes push notification support; loading it there stops the app at startup.
 */
import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";

/** True when running inside the Expo Go app (testing), not an airX build. */
export const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

function loadNotifications(): typeof import("expo-notifications") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("expo-notifications");
}

const PUSH_KEY = "airx_push_enabled";

export function pushEnabled() {
  return localStorage.getItem(PUSH_KEY) === "true";
}

export async function setPushEnabled(on: boolean): Promise<boolean> {
  if (!on) {
    localStorage.setItem(PUSH_KEY, "false");
    return true;
  }
  if (Platform.OS === "web" || IN_EXPO_GO) {
    localStorage.setItem(PUSH_KEY, "true");
    return true;
  }
  try {
    const Notifications = loadNotifications();
    const current = await Notifications.getPermissionsAsync();
    let granted = current.granted;
    if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
    localStorage.setItem(PUSH_KEY, granted ? "true" : "false");
    if (granted) await registerDeviceToken();
    return granted;
  } catch {
    return false;
  }
}

/** Waiting on the backend: POST the device token once a registration endpoint is added. */
export async function registerDeviceToken() {
  return;
}
