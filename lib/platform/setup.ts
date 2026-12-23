/**
 * Phone adapter for the website's logic files in lib/web and lib/web-shared.
 *
 * Those files expect a browser: localStorage, sessionStorage, NEXT_PUBLIC_* settings and
 * relative "/api/v1/..." addresses served by the website. This file supplies the phone
 * equivalents so the same files run in the app:
 *
 *  - localStorage    -> kept in memory, saved to the device. Login tokens and the user record
 *                       go to the iPhone Keychain / Android Keystore (expo-secure-store).
 *  - sessionStorage  -> kept in memory for the current app session (like a browser tab).
 *  - "/api/..."      -> sent to EXPO_PUBLIC_API_ORIGIN (the gateway server).
 *  - NEXT_PUBLIC_*   -> filled from the matching EXPO_PUBLIC_* values.
 *
 * Import this file before anything else (see index.js) and await storageReady before rendering.
 */
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

const SECURE_KEYS = new Set(["auth_token", "auth_refresh_token", "user_data", "session_token"]);
const PREFIX = "airx.ls.";
const isNativeApp = Platform.OS === "ios" || Platform.OS === "android";

class DeviceStorage implements Storage {
  private data = new Map<string, string>();
  constructor(private persist: boolean) {}

  get length() {
    return this.data.size;
  }
  key(index: number) {
    return Array.from(this.data.keys())[index] ?? null;
  }
  getItem(key: string) {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  setItem(key: string, value: string) {
    const v = String(value);
    this.data.set(key, v);
    if (!this.persist) return;
    if (SECURE_KEYS.has(key)) SecureStore.setItemAsync(key, v).catch(() => {});
    else AsyncStorage.setItem(PREFIX + key, v).catch(() => {});
  }
  removeItem(key: string) {
    this.data.delete(key);
    if (!this.persist) return;
    if (SECURE_KEYS.has(key)) SecureStore.deleteItemAsync(key).catch(() => {});
    else AsyncStorage.removeItem(PREFIX + key).catch(() => {});
  }
  clear() {
    for (const key of Array.from(this.data.keys())) this.removeItem(key);
  }
  /** Load saved values once at start-up. */
  async hydrate() {
    try {
      const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
      const pairs = await AsyncStorage.multiGet(keys);
      for (const [k, v] of pairs) if (v != null) this.data.set(k.slice(PREFIX.length), v);
    } catch {}
    for (const key of SECURE_KEYS) {
      try {
        const v = await SecureStore.getItemAsync(key);
        if (v != null) this.data.set(key, v);
      } catch {}
    }
  }
}

const g = globalThis as any;
let ready: Promise<void> = Promise.resolve();

if (isNativeApp) {
  const local = new DeviceStorage(true);
  g.localStorage = local;
  g.sessionStorage = new DeviceStorage(false);
  ready = local.hydrate();
}

// Settings the web files read, taken from the app's EXPO_PUBLIC_* values.
const env = (process.env ?? {}) as Record<string, string | undefined>;
// The website's rate code builds its address with new URL(...), which needs a full address, so give it one.
const ORIGIN_FOR_ENV = (process.env.EXPO_PUBLIC_API_ORIGIN ?? "").replace(/\/+$/, "");
env.NEXT_PUBLIC_API_URL = ORIGIN_FOR_ENV ? `${ORIGIN_FOR_ENV}/api/v1` : "/api/v1";
env.NEXT_PUBLIC_ENABLE_SAMPLE_FALLBACK = process.env.EXPO_PUBLIC_ENABLE_SAMPLE_DATA === "true" ? "true" : "false";
// Same source of truth for the newer flag name the web client uses — off unless sample data is on.
env.NEXT_PUBLIC_ENABLE_AUTH_MOCK_FALLBACK = env.NEXT_PUBLIC_ENABLE_SAMPLE_FALLBACK;
env.NEXT_PUBLIC_ENABLE_NON_FX_BACKEND = "true";
env.NEXT_PUBLIC_PLATFORM_CODE = "remittance_app";

// Relative "/api/..." addresses go to the gateway server.
export const API_ORIGIN = (process.env.EXPO_PUBLIC_API_ORIGIN ?? "").replace(/\/+$/, "");
const realFetch: typeof fetch = g.fetch.bind(g);
g.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
  if (typeof input === "string" && input.startsWith("/") && API_ORIGIN) {
    return realFetch(API_ORIGIN + input, init);
  }
  return realFetch(input as any, init);
};

/** Resolves once saved values (login, language, settings) are loaded. */
export const storageReady = ready;

// Web preview only: browsers draw a black focus box around inputs. Phones don't, so hide it.
if (Platform.OS === "web" && typeof document !== "undefined") {
  const style = document.createElement("style");
  style.textContent = "input:focus,textarea:focus{outline:none!important}";
  document.head.appendChild(style);
}

// Demo mode wraps fetch after the setup above (require keeps this order; an import would run first).
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("./demo-mode");
