import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "goozx_auth_token";
const REFRESH_KEY = "goozx_refresh_token";
const USER_KEY = "goozx_user";
const SESSION_KEY = "goozx_session_token";

export const storage = {
  async getToken(): Promise<string | null> {
    return SecureStore.getItemAsync(TOKEN_KEY);
  },

  async setToken(token: string): Promise<void> {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  },

  async getRefreshToken(): Promise<string | null> {
    return SecureStore.getItemAsync(REFRESH_KEY);
  },

  async setRefreshToken(token: string): Promise<void> {
    await SecureStore.setItemAsync(REFRESH_KEY, token);
  },

  async getSessionToken(): Promise<string | null> {
    return SecureStore.getItemAsync(SESSION_KEY);
  },

  async setSessionToken(token: string): Promise<void> {
    await SecureStore.setItemAsync(SESSION_KEY, token);
  },

  async removeSessionToken(): Promise<void> {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  },

  async getUser(): Promise<any | null> {
    const raw = await SecureStore.getItemAsync(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  async setUser(user: any): Promise<void> {
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
  },

  async clearAll(): Promise<void> {
    await Promise.all([
      SecureStore.deleteItemAsync(TOKEN_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
      SecureStore.deleteItemAsync(USER_KEY),
      SecureStore.deleteItemAsync(SESSION_KEY),
    ]);
  },
};
