/**
 * Sign-in session for the app.
 * Session rules are ported from the website (shared/lib/auth-context.tsx): same storage keys,
 * same expiry handling and the same 30-minute inactivity logout. Tokens live in the phone's
 * secure storage through lib/platform/setup.ts.
 * Added for mobile: optional Face ID / fingerprint lock when the app is reopened.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, Platform } from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import type { User } from "@airx/shared/lib/api-types";
import { AUTH_INACTIVITY_TIMEOUT_MS, AUTH_LAST_ACTIVITY_STORAGE_KEY } from "@airx/shared/lib/auth-context";
import { login as loginRequest } from "./web/api/auth";

const AUTH_TOKEN_KEY = "auth_token";
const AUTH_REFRESH_TOKEN_KEY = "auth_refresh_token";
const AUTH_EXPIRES_AT_KEY = "auth_expires_at";
const USER_DATA_KEY = "user_data";
const LEGACY_SESSION_TOKEN_KEY = "session_token";
const BIOMETRIC_KEY = "airx_biometric_enabled";

type AuthSession = { token: string; refreshToken?: string; expiresAt?: number };
type AuthSessionOptions = { refreshToken?: string; expiresIn?: number; expiresAt?: number | string };

function resolveExpiresAt(options?: AuthSessionOptions) {
  if (!options) return undefined;
  if (typeof options.expiresAt === "number") return options.expiresAt;
  if (typeof options.expiresAt === "string") {
    const parsed = Date.parse(options.expiresAt);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  if (typeof options.expiresIn === "number" && options.expiresIn > 0) return Date.now() + options.expiresIn * 1000;
  return undefined;
}

function clearStoredAuthSession() {
  localStorage.removeItem(LEGACY_SESSION_TOKEN_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
  localStorage.removeItem(AUTH_EXPIRES_AT_KEY);
  localStorage.removeItem(AUTH_LAST_ACTIVITY_STORAGE_KEY);
  localStorage.removeItem(USER_DATA_KEY);
}

function readStoredAuthSession(): { user: User; session: AuthSession } | null {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  const userData = localStorage.getItem(USER_DATA_KEY);
  if (!token || !userData) {
    clearStoredAuthSession();
    return null;
  }
  try {
    const expiresAtValue = localStorage.getItem(AUTH_EXPIRES_AT_KEY);
    const expiresAt = expiresAtValue ? Number(expiresAtValue) : undefined;
    if (expiresAt && expiresAt <= Date.now()) {
      clearStoredAuthSession();
      return null;
    }
    const lastActivity = Number(localStorage.getItem(AUTH_LAST_ACTIVITY_STORAGE_KEY));
    if (lastActivity && Date.now() - lastActivity > AUTH_INACTIVITY_TIMEOUT_MS) {
      clearStoredAuthSession();
      return null;
    }
    return {
      user: JSON.parse(userData) as User,
      session: {
        token,
        refreshToken: localStorage.getItem(AUTH_REFRESH_TOKEN_KEY) || undefined,
        expiresAt: Number.isFinite(expiresAt) ? expiresAt : undefined,
      },
    };
  } catch {
    clearStoredAuthSession();
    return null;
  }
}

/** The account whose transfers, saved recipients and settings are stored on this phone. */
const DEVICE_ACCOUNT_KEY = "airx_device_account";

/** Data kept on the phone for one account. Cleared when a different account signs in. */
const ACCOUNT_KEYS = [
  "airx_last_receipt",
  "airx_prefill_account",
  "airx_saved_recipients",
  "airx_wallet_phone",
  "airx_wallet_country",
  "daily_tx_log",
  BIOMETRIC_KEY,
];
const ACCOUNT_KEY_PREFIXES = ["remittance_"];

/**
 * Records which account uses this phone. When a different account signs in, removes the previous
 * account's receipts, saved recipients, send flow state and biometric setting.
 * Returns true when the previous account's data was removed.
 */
function claimDeviceForAccount(user: User): boolean {
  const account = String(user.id || user.email || "").toLowerCase();
  if (!account) return false;
  const previous = localStorage.getItem(DEVICE_ACCOUNT_KEY);
  localStorage.setItem(DEVICE_ACCOUNT_KEY, account);
  if (!previous || previous === account) return false;

  const stale: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && (ACCOUNT_KEYS.includes(key) || ACCOUNT_KEY_PREFIXES.some((p) => key.startsWith(p)))) stale.push(key);
  }
  stale.forEach((key) => localStorage.removeItem(key));
  sessionStorage.clear();
  return true;
}

function writeStoredAuthSession(user: User, token: string, options?: AuthSessionOptions): AuthSession {
  const expiresAt = resolveExpiresAt(options);
  const refreshToken = options?.refreshToken;
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(USER_DATA_KEY, JSON.stringify(user));
  localStorage.setItem(AUTH_LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
  if (refreshToken) localStorage.setItem(AUTH_REFRESH_TOKEN_KEY, refreshToken);
  else localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
  if (expiresAt) localStorage.setItem(AUTH_EXPIRES_AT_KEY, String(expiresAt));
  else localStorage.removeItem(AUTH_EXPIRES_AT_KEY);
  return { token, refreshToken, expiresAt };
}

export type BiometricInfo = { available: boolean; label: string };

type AuthCtx = {
  user: User | null;
  session: AuthSession | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  locked: boolean;
  biometricEnabled: boolean;
  biometric: BiometricInfo;
  login: (emailOrPhone: string, password: string) => Promise<User>;
  logout: () => void;
  setUser: (u: User | null) => void;
  setAuthSession: (user: User, token: string, options?: AuthSessionOptions) => void;
  setBiometricEnabled: (on: boolean) => Promise<boolean>;
  unlock: () => Promise<boolean>;
  confirmWithBiometrics: (reason: string) => Promise<boolean>;
  touch: () => void;
};

const AuthContext = createContext<AuthCtx | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [biometricEnabled, setBioState] = useState(false);
  const [biometric, setBiometric] = useState<BiometricInfo>({ available: false, label: "Face ID" });
  const lastBackground = useRef<number | null>(null);

  useEffect(() => {
    (async () => {
      let info: BiometricInfo = { available: false, label: Platform.OS === "ios" ? "Face ID" : "Fingerprint" };
      if (Platform.OS === "ios" || Platform.OS === "android") {
        try {
          const has = await LocalAuthentication.hasHardwareAsync();
          const enrolled = await LocalAuthentication.isEnrolledAsync();
          const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
          const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
          info = {
            available: has && enrolled,
            label: face ? (Platform.OS === "ios" ? "Face ID" : "Face unlock") : Platform.OS === "ios" ? "Touch ID" : "Fingerprint",
          };
        } catch {}
      }
      setBiometric(info);
      const bioOn = localStorage.getItem(BIOMETRIC_KEY) === "true" && info.available;
      setBioState(bioOn);
      const stored = readStoredAuthSession();
      if (stored) {
        setUserState(stored.user);
        setSession(stored.session);
        if (bioOn) setLocked(true);
      }
      setIsLoading(false);
    })();
  }, []);

  // Inactivity rule from the website, checked when the app comes back to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background" || state === "inactive") {
        lastBackground.current = Date.now();
        return;
      }
      if (state === "active" && session) {
        const stored = readStoredAuthSession();
        if (!stored) {
          setUserState(null);
          setSession(null);
          setLocked(false);
          return;
        }
        if (biometricEnabled && lastBackground.current && Date.now() - lastBackground.current > 60_000) setLocked(true);
      }
    });
    return () => sub.remove();
  }, [session, biometricEnabled]);

  const touch = useCallback(() => {
    if (localStorage.getItem(AUTH_TOKEN_KEY)) localStorage.setItem(AUTH_LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
  }, []);

  const setAuthSession = useCallback((nextUser: User, token: string, options?: AuthSessionOptions) => {
    const next = writeStoredAuthSession(nextUser, token, options);
    setUserState(nextUser);
    setSession(next);
    setLocked(false);
  }, []);

  const login = useCallback(
    async (emailOrPhone: string, password: string) => {
      const response = await loginRequest({ emailOrPhone: emailOrPhone.trim(), password });
      const refreshToken =
        typeof response.refreshToken === "string"
          ? response.refreshToken
          : typeof (response.user as any).refreshToken === "string"
            ? ((response.user as any).refreshToken as string)
            : undefined;
      if (claimDeviceForAccount(response.user as User)) setBioState(false);
      setAuthSession(response.user as User, response.token, { refreshToken, expiresIn: response.expiresIn });
      return response.user as User;
    },
    [setAuthSession]
  );

  const logout = useCallback(() => {
    clearStoredAuthSession();
    setUserState(null);
    setSession(null);
    setLocked(false);
  }, []);

  const setUser = useCallback((u: User | null) => {
    setUserState(u);
    if (u) localStorage.setItem(USER_DATA_KEY, JSON.stringify(u));
    else localStorage.removeItem(USER_DATA_KEY);
  }, []);

  const authenticate = async (promptMessage: string) => {
    if (!biometric.available) return false;
    try {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage, cancelLabel: "Cancel", disableDeviceFallback: false });
      return r.success;
    } catch {
      return false;
    }
  };

  const setBiometricEnabled = async (on: boolean) => {
    if (on) {
      const ok = await authenticate(`Turn on ${biometric.label} for airX`);
      if (!ok) return false;
    }
    localStorage.setItem(BIOMETRIC_KEY, on ? "true" : "false");
    setBioState(on);
    return true;
  };

  const unlock = async () => {
    const ok = await authenticate("Unlock airX");
    if (ok) {
      setLocked(false);
      touch();
    }
    return ok;
  };

  const confirmWithBiometrics = async (reason: string) => {
    if (!biometricEnabled) return true;
    return authenticate(reason);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isLoading,
        isAuthenticated: !!session && !!user,
        locked,
        biometricEnabled,
        biometric,
        login,
        logout,
        setUser,
        setAuthSession,
        setBiometricEnabled,
        unlock,
        confirmWithBiometrics,
        touch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
