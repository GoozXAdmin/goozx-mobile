import { storage } from "./storage";

const API_BASE =
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3001/api/v1";

async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await storage.getToken();
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Platform-Code": "mobile_app",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function apiGet<T>(path: string): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, { method: "GET", headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message ?? `GET ${path} → ${res.status}`);
  }
  return res.json();
}

async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message ?? `POST ${path} → ${res.status}`);
  }
  return res.json();
}

async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    method: "PATCH",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message ?? `PATCH ${path} → ${res.status}`);
  }
  return res.json();
}

// ── Types ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  phoneNumber?: string;
  country?: string;
  emailVerified?: boolean;
  passwordSet?: boolean;
  mfaEnabled?: boolean;
  mfaMethod?: string;
  customerReferenceNo?: string;
  createdAt?: string;
}

export interface AuthResult {
  user: User;
  token: string | null;
  refreshToken?: string;
  mfaRequired?: boolean;
  mfaSessionToken?: string;
  mfaMethod?: string;
  expiresIn?: number;
}

export interface UserLookupResult {
  message: string;
  sessionToken: string;
  otpCode?: string;
  otpType: string;
  expiresIn: number;
}

export interface OtpVerifyResult {
  message: string;
  tempToken: string;
  user: User;
}

export interface LoginCompleteResult {
  message: string;
  user: User;
  token: string;
  refreshToken?: string;
  expiresIn?: number;
}

export interface Transaction {
  id: string;
  referenceNumber?: string;
  amount: number;
  currency: string;
  fee?: number;
  exchangeRate?: number;
  status: string;
  statusCode?: number;
  type?: string;
  sender?: Record<string, any>;
  receiver?: Record<string, any>;
  receiverBank?: Record<string, any>;
  note?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface FxQuote {
  fromCurrency: string;
  toCurrency: string;
  rate: number;
  inverseRate: number;
  provider?: string;
  expiresAt?: string;
}

export interface BankRate {
  bankCode: string;
  bankName: string;
  buyRate: number;
  sellRate: number;
  lastUpdated: string;
}

// ── API Client ───────────────────────────────────────────────────────────────

export const api = {
  // ── Auth (Step-by-step flow: userlookup → verify-otp → login) ──────────

  auth: {
    /** Step 1: Lookup user by email, sends OTP */
    async userLookup(email: string): Promise<UserLookupResult> {
      const res = await apiPost<UserLookupResult>("/auth/userlookup", {
        email,
      });
      if (res.sessionToken) {
        await storage.setSessionToken(res.sessionToken);
      }
      return res;
    },

    /** Step 2: Verify OTP code */
    async verifyOtp(otp: string): Promise<OtpVerifyResult> {
      const sessionToken = await storage.getSessionToken();
      const headers = await getAuthHeaders();
      if (sessionToken) {
        headers["Authorization"] = `Bearer ${sessionToken}`;
      }

      const res = await fetch(`${API_BASE}/auth/verify-otp`, {
        method: "POST",
        headers,
        body: JSON.stringify({ otp }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message ?? "OTP verification failed");
      }
      return res.json();
    },

    /** Step 3: Complete login with password (uses tempToken from step 2) */
    async login(
      password: string,
      tempToken: string
    ): Promise<LoginCompleteResult> {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${tempToken}`,
          "X-Platform-Code": "mobile_app",
        },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message ?? "Login failed");
      }
      const data = await res.json();

      // Persist tokens
      if (data.token) {
        await storage.setToken(data.token);
      }
      if (data.refreshToken) {
        await storage.setRefreshToken(data.refreshToken);
      }
      if (data.user) {
        await storage.setUser(data.user);
      }
      await storage.removeSessionToken();

      return data;
    },

    /** Direct login (email + password, used when OTP flow isn't required) */
    async directLogin(
      email: string,
      password: string
    ): Promise<AuthResult> {
      const data = await apiPost<AuthResult>("/auth/direct-login", {
        email,
        password,
      });
      if (data.token) {
        await storage.setToken(data.token);
      }
      if (data.refreshToken) {
        await storage.setRefreshToken(data.refreshToken);
      }
      if (data.user) {
        await storage.setUser(data.user);
      }
      return data;
    },

    /** MFA verification during login */
    async verifyMfa(
      mfaSessionToken: string,
      otpCode: string
    ): Promise<LoginCompleteResult> {
      const data = await apiPost<LoginCompleteResult>("/auth/verify-mfa", {
        mfaSessionToken,
        otpCode,
      });
      if (data.token) {
        await storage.setToken(data.token);
      }
      if (data.refreshToken) {
        await storage.setRefreshToken(data.refreshToken);
      }
      if (data.user) {
        await storage.setUser(data.user);
      }
      return data;
    },

    /** Register new account */
    async register(body: {
      email: string;
      firstName: string;
      lastName: string;
      password: string;
      phoneNumber?: string;
      country?: string;
    }): Promise<AuthResult> {
      return apiPost<AuthResult>("/auth/register", body);
    },

    /** Get current user profile */
    async getProfile(): Promise<User> {
      return apiGet<User>("/auth/me");
    },

    async logout(): Promise<void> {
      try {
        await apiPost("/auth/logout");
      } catch {
        // ignore — clear local state anyway
      }
      await storage.clearAll();
    },

    /** Forgot password — sends reset OTP */
    async forgotPassword(email: string) {
      return apiPost("/auth/forgot-password", { email });
    },

    /** Set initial password (after OTP flow for new users) */
    async setPassword(
      newPassword: string,
      confirmPassword: string,
      tempToken: string
    ) {
      const res = await fetch(`${API_BASE}/auth/set-password`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tempToken}`,
        },
        body: JSON.stringify({ newPassword, confirmPassword }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message ?? "Set password failed");
      }
      return res.json();
    },
  },

  // ── Transactions ─────────────────────────────────────────────────────────

  transactions: {
    async list(params?: {
      page?: number;
      limit?: number;
      status?: string;
    }): Promise<{ items: Transaction[]; total: number }> {
      const qs = new URLSearchParams();
      if (params?.page) qs.set("page", String(params.page));
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.status) qs.set("status", params.status);
      return apiGet(`/transactions/remittance?${qs}`);
    },

    async getById(id: string): Promise<Transaction> {
      return apiGet(`/transactions/remittance/${id}`);
    },

    async create(body: {
      amount: number;
      currency?: string;
      paymentMethod: string;
      sender: Record<string, any>;
      receiver: Record<string, any>;
      receiverBank: Record<string, any>;
      exchangeRate?: number;
      note?: string;
    }): Promise<Transaction> {
      return apiPost("/transactions/remittance/log", {
        ...body,
        platform: "MOBILE_APP",
        status: "initiated",
        statusCode: 100,
      });
    },

    async updateStatus(
      id: string,
      body: { status: string; statusCode?: number; note?: string }
    ): Promise<void> {
      await apiPatch(`/transactions/remittance/${id}/status`, {
        ...body,
        platform: "MOBILE_APP",
      });
    },
  },

  // ── FX Rates ─────────────────────────────────────────────────────────────

  rates: {
    async getQuote(
      from: string,
      to: string,
      amount?: number
    ): Promise<FxQuote> {
      const qs = new URLSearchParams({ from, to });
      if (amount) qs.set("amount", String(amount));
      return apiGet(`/fx-control/quote?${qs}`);
    },

    async getCurrent(): Promise<BankRate[]> {
      return apiGet("/fx-control/current");
    },
  },

  // ── Recipients ───────────────────────────────────────────────────────────

  recipients: {
    async list(): Promise<any[]> {
      return apiGet("/recipients");
    },

    async create(body: {
      name: string;
      phone?: string;
      accountNumber: string;
      accountType: string;
      country: string;
      bankName?: string;
    }): Promise<any> {
      return apiPost("/recipients", body);
    },

    async validateAccount(body: {
      bankCode: string;
      accountNumber: string;
    }): Promise<any> {
      return apiPost("/recipients/validate", body);
    },
  },

  // ── Support ──────────────────────────────────────────────────────────────

  support: {
    async createTicket(body: {
      subject: string;
      message: string;
      category?: string;
      priority?: string;
    }): Promise<any> {
      return apiPost("/support/contact", body);
    },
  },
};
