import {
  mockUser,
  mockRecipients,
  mockWalletBalances,
  mockTransactions,
} from "./mock-data";
import type {
  ApiResponse,
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  OTPRequest,
} from "./api-types";
import {
  currentExchangeRate,
  fetchCurrentBankRate,
  getBankExchangeRates,
} from "./exchange-rates";
import { validateRecipientIdentifier } from "./recipient-validation";

// Keep mock API responses fast while still showing a brief loading state.
const MOCK_DELAY_MULTIPLIER = 0.18;
const MOCK_MIN_DELAY_MS = 80;
const delay = (ms = 500) =>
  new Promise((resolve) =>
    setTimeout(resolve, Math.max(MOCK_MIN_DELAY_MS, Math.round(ms * MOCK_DELAY_MULTIPLIER)))
  );

// Generate unique IDs
const generateId = () =>
  `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

// Generate reference numbers
const generateReferenceNumber = () => {
  const year = new Date().getFullYear();
  const random = Math.floor(Math.random() * 999999)
    .toString()
    .padStart(6, "0");
  return `ZMN-${year}-${random}`;
};

// In-memory storage for mock data (simulates database)
const getInitialStorage = () => ({
  users: [mockUser],
  recipients: [...mockRecipients],
  transactions: [...mockTransactions] as any[],
  walletBalances: { ...mockWalletBalances },
  onboarding: {} as Record<string, any>,
  sessions: new Map<string, { userId: string; expiresAt: number }>(),
});

// Persistent storage for mock data (survives page reloads)
let storage: ReturnType<typeof getInitialStorage>;
const STORAGE_KEY = "airx_remittance_mock_storage";

const getStorage = () => {
  if (storage) return storage;

  if (typeof window !== "undefined") {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        storage = JSON.parse(saved);
        // Ensure all required keys exist (defensive against older storage versions)
        if (!storage.onboarding) storage.onboarding = {};
        if (!storage.users) storage.users = [];
        if (!storage.recipients) storage.recipients = [];
        if (!storage.transactions) storage.transactions = [];
        if (!storage.walletBalances) storage.walletBalances = { ...mockWalletBalances };
        return storage;
      } catch (e) {
        console.error("Failed to load mock storage", e);
      }
    }
  }

  storage = getInitialStorage();
  return storage;
};

const saveStorage = () => {
  if (typeof window !== "undefined" && storage) {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(storage));
  }
};

const getCustomerOnboarding = (customerId: string) => {
  const store = getStorage();
  if (!store.onboarding[customerId]) {
    store.onboarding[customerId] = {
      current_step: 1,
      email_verified: false,
      phone_verified: false,
      kyc_submitted: false,
      address_added: false,
      documents_uploaded: 0,
      documents_required: 2,
      all_documents_uploaded: false,
      kyc_status: "pending_verification",
      compliance_status: "pending_verification",
    };
  }
  return store.onboarding[customerId];
};

// Helper to create API responses
function createResponse<T>(data: T, success = true): ApiResponse<T> {
  return {
    success,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: generateId(),
    },
  };
}

function createErrorResponse<T = unknown>(
  code: string,
  message: string,
  details?: unknown
): ApiResponse<T> {
  return {
    success: false,
    error: { code, message, details },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: generateId(),
    },
  };
}

const OTP_STORAGE_KEY = "remittance_otp_codes";

function getOTPStorage(): Map<string, { code: string; expiresAt: number }> {
  if (typeof window === "undefined") return new Map();
  try {
    const stored = localStorage.getItem(OTP_STORAGE_KEY);
    return stored ? new Map(Object.entries(JSON.parse(stored))) : new Map();
  } catch {
    return new Map();
  }
}

function setOTPStorage(otpMap: Map<string, { code: string; expiresAt: number }>) {
  if (typeof window === "undefined") return;
  localStorage.setItem(OTP_STORAGE_KEY, JSON.stringify(Object.fromEntries(otpMap)));
}

function resolveBackendApiBase() {
  const rawBase = process.env.NEXT_PUBLIC_API_URL || "/api/v1";
  const trimmed = rawBase.replace(/\/+$/, "");
  if (trimmed.endsWith("/api/v1")) return trimmed;
  if (trimmed.endsWith("/api")) return `${trimmed}/v1`;
  return `${trimmed}/api/v1`;
}

const BACKEND_API_BASE = resolveBackendApiBase();
const BACKEND_REQUEST_TIMEOUT_MS = 10000;
const BACKEND_COOLDOWN_MS = 15000;
let backendCooldownUntil = 0;
const ENABLE_NON_FX_BACKEND =
  process.env.NEXT_PUBLIC_ENABLE_NON_FX_BACKEND !== "false";
// Built-in sample answers stand in for the server only when this is switched on (demo and preview builds).
// Otherwise a missing or unreachable server is reported as an error, never as a pretend success.
const ENABLE_SAMPLE_FALLBACK = process.env.NEXT_PUBLIC_ENABLE_SAMPLE_FALLBACK === "true";
const SERVER_UNREACHABLE_MESSAGE =
  "We couldn't reach airX right now. Please check your connection and try again in a few seconds.";
const DEFAULT_OTP_CODE = "000000";
const AIRX_WALLET_PUSH_PREFIX = "wallet_push_";

type AirxWalletCountry = "USA" | "CAD" | "UAE" | "SAU";

const AIRX_WALLET_COUNTRY_CONFIG: Record<
  AirxWalletCountry,
  { dialCode: string; walletLabel: string }
> = {
  USA: { dialCode: "+1", walletLabel: "US-based AirX Wallet" },
  CAD: { dialCode: "+1", walletLabel: "Canada-based AirX Wallet" },
  UAE: { dialCode: "+971", walletLabel: "UAE-based AirX Wallet" },
  SAU: { dialCode: "+966", walletLabel: "Saudi Arabia-based AirX Wallet" },
};

const generateOtpCode = () => DEFAULT_OTP_CODE;

type RemittancePaymentMethod = "mastercard" | "visa" | "wallet_balance" | "ach";

function normalizePaymentMethod(value: unknown): RemittancePaymentMethod {
  if (value === "mastercard" || value === "visa" || value === "wallet_balance" || value === "ach") {
    return value;
  }
  return "mastercard";
}

function isCardPaymentMethod(value: unknown): value is "mastercard" | "visa" {
  return value === "mastercard" || value === "visa";
}

function isWalletPaymentMethod(value: unknown): value is "wallet_balance" {
  return value === "wallet_balance";
}

function normalizePhoneByCountry(
  value: string,
  walletCountry: AirxWalletCountry
): string | null {
  const config = AIRX_WALLET_COUNTRY_CONFIG[walletCountry];
  if (!config) return null;

  const raw = value.trim();
  if (raw.startsWith("+")) {
    const normalized = `+${raw.replace(/\D/g, "")}`;
    return normalized.length > 6 ? normalized : null;
  }

  const digits = raw.replace(/\D/g, "");

  if (walletCountry === "USA" || walletCountry === "CAD") {
    if (digits.length === 10) return `${config.dialCode}${digits}`;
    if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
    return null;
  }

  if (walletCountry === "UAE" || walletCountry === "SAU") {
    if (digits.length === 10 && digits.startsWith("0")) {
      return `${config.dialCode}${digits.slice(1)}`;
    }
    if (digits.length === 9) {
      return `${config.dialCode}${digits}`;
    }
    return null;
  }

  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasUsableData(data: unknown): boolean {
  if (data === null || data === undefined) return false;
  if (Array.isArray(data)) return data.length > 0;
  if (isRecord(data)) return Object.keys(data).length > 0;
  return true;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function normalizeApiResponse<T>(payload: Record<string, unknown>): ApiResponse<T> | null {
  if (typeof payload.success !== "boolean") {
    return null;
  }

  const normalized: ApiResponse<T> = {
    success: payload.success,
  };

  if ("data" in payload) {
    normalized.data = payload.data as T;
  }

  const error = payload.error;
  if (
    isRecord(error) &&
    typeof error.code === "string" &&
    typeof error.message === "string"
  ) {
    normalized.error = {
      code: error.code,
      message: error.message,
      details: error.details,
    };
  }

  const meta = payload.meta;
  if (
    isRecord(meta) &&
    typeof meta.timestamp === "string" &&
    typeof meta.requestId === "string"
  ) {
    normalized.meta = {
      timestamp: meta.timestamp,
      requestId: meta.requestId,
    };
  }

  return normalized;
}

async function requestBackend<T>(
  path: string,
  init: RequestInit = {},
  token?: string
): Promise<ApiResponse<T>> {
  if (!ENABLE_NON_FX_BACKEND) {
    return createErrorResponse("BACKEND_DISABLED", "Backend integration is disabled");
  }

  if (Date.now() < backendCooldownUntil) {
    return createErrorResponse("BACKEND_COOLDOWN", SERVER_UNREACHABLE_MESSAGE);
  }

  const endpoint = path.startsWith("/") ? path : `/${path}`;
  const headers = new Headers(init.headers);
  const isMultipartBody = typeof FormData !== "undefined" && init.body instanceof FormData;
  const authHeaderValues = authHeaders(token);
  Object.entries(authHeaderValues).forEach(([key, value]) => {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  });
  if (!headers.has("Accept")) headers.set("Accept", "application/json");
  if (!headers.has("X-Platform-Code")) headers.set("X-Platform-Code", "remittance_app");
  if (init.body && !isMultipartBody && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), BACKEND_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${BACKEND_API_BASE}${endpoint}`, {
      ...init,
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) {
      const contentType = response.headers.get("content-type") || "";
      const payload = contentType.includes("application/json")
        ? ((await response.json().catch(() => null)) as unknown)
        : ((await response.text().catch(() => "")) as unknown);

      if (response.status >= 500) {
        backendCooldownUntil = Date.now() + BACKEND_COOLDOWN_MS;
      }

      return createErrorResponse<T>(
        `HTTP_${response.status}`,
        extractBackendErrorMessage(payload, response.statusText || "Something went wrong. Please try again."),
        payload
      );
    }

    const payload = (await response.json()) as unknown;
    if (!isRecord(payload)) {
      return createErrorResponse<T>("INVALID_RESPONSE", "Something went wrong. Please try again.");
    }

    const normalizedApiResponse = normalizeApiResponse<T>(payload);
    if (normalizedApiResponse) {
      backendCooldownUntil = 0;
      return normalizedApiResponse;
    }

    if ("data" in payload) {
      backendCooldownUntil = 0;
      return createResponse(payload.data as T);
    }

    backendCooldownUntil = 0;
    return createResponse(payload as T);
  } catch {
    backendCooldownUntil = Date.now() + BACKEND_COOLDOWN_MS;
    return createErrorResponse<T>("BACKEND_UNAVAILABLE", SERVER_UNREACHABLE_MESSAGE);
  } finally {
    clearTimeout(timeoutId);
  }
}

async function requestBackendBlob(
  path: string,
  token?: string
): Promise<ApiResponse<Blob>> {
  if (!ENABLE_NON_FX_BACKEND || Date.now() < backendCooldownUntil) {
    return createErrorResponse("BACKEND_UNAVAILABLE", SERVER_UNREACHABLE_MESSAGE);
  }

  const endpoint = path.startsWith("/") ? path : `/${path}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), BACKEND_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${BACKEND_API_BASE}${endpoint}`, {
      method: "GET",
      headers: authHeaders(token),
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status >= 500) {
        backendCooldownUntil = Date.now() + BACKEND_COOLDOWN_MS;
      }
      return createErrorResponse(
        `HTTP_${response.status}`,
        response.statusText || "Document request failed"
      );
    }

    backendCooldownUntil = 0;
    return createResponse(await response.blob());
  } catch {
    backendCooldownUntil = Date.now() + BACKEND_COOLDOWN_MS;
    return createErrorResponse<Blob>("BACKEND_UNAVAILABLE", SERVER_UNREACHABLE_MESSAGE);
  } finally {
    clearTimeout(timeoutId);
  }
}

function shouldUseBackendResponse<T>(
  response: ApiResponse<T> | null,
  allow404AsError = false
): response is ApiResponse<T> {
  if (!response) return false;
  if (response.success) return true;

  // If it's a 404 and we don't want to treat 404 as a terminal error, return false (fall through to mock)
  if (response.error?.code === "HTTP_404" && !allow404AsError) return false;

  // For other errors (401, 400, 500, etc.), we usually want to show the real error unless it's a connection or rate limit issue
  if (response.error?.code === "BACKEND_UNAVAILABLE" || response.error?.code === "HTTP_429") return false;

  return true;
}

/**
 * The answer to give when sample answers are switched off: the server's own error, or a plain
 * "couldn't reach airX" when the server was unreachable, missing the route, or sent nothing usable.
 */
function serverOnlyResponse(response: ApiResponse<any> | null): ApiResponse<any> {
  const unreachable = !response || response.error?.code === "BACKEND_UNAVAILABLE" || response.error?.code === "HTTP_404";
  if (response && !response.success && !unreachable) return response;
  return createErrorResponse("BACKEND_UNAVAILABLE", SERVER_UNREACHABLE_MESSAGE);
}

function hasAuthResponseShape(data: unknown): data is AuthResponse {
  if (!isRecord(data)) return false;
  if (typeof data.token !== "string" || !data.token) return false;
  return isRecord(data.user);
}

function normalizeKycStatus(
  value: unknown
): "not_submitted" | "pending" | "approved" | "rejected" | "info_requested" | "sent_back" {
  // Keep aligned with packages/.../api-types.ts (User.kycStatus) and with
  // normalizeKycStatus in lib/api/auth.ts. Both normalizers feed the
  // auth-context user.kycStatus that the dashboard banner / kyc-status
  // page key off. If the BE returns a value we don't recognize we fall
  // through to "pending" so the dashboard still shows an "under review"
  // state instead of silently masking the status.
  const status = String(value || "").toLowerCase();
  if (["approved", "active", "full", "premium"].includes(status)) return "approved";
  if (["blocked", "closed", "rejected"].includes(status)) return "rejected";
  if (status === "not_submitted") return "not_submitted";
  if (status === "info_requested") return "info_requested";
  if (status === "sent_back") return "sent_back";
  return "pending";
}

function normalizeCustomerAuthResponse(response: ApiResponse<any> | null): ApiResponse<AuthResponse> | null {
  if (!response?.success || !isRecord(response.data)) return null;

  const data = response.data;
  const token = typeof data.access_token === "string" ? data.access_token : data.token;
  if (typeof token !== "string" || !token) return null;

  const customerId = String(data.customer_id || data.id || "");
  const firstName = typeof data.first_name === "string" ? data.first_name : undefined;
  const lastName = typeof data.last_name === "string" ? data.last_name : undefined;
  const businessName = typeof data.business_name === "string" ? data.business_name : undefined;
  const displayName = businessName || [firstName, lastName].filter(Boolean).join(" ") || String(data.email || "Customer");

  return createResponse<AuthResponse>({
    user: {
      id: customerId,
      email: String(data.email || ""),
      name: displayName,
      phone: typeof data.phone_number === "string" ? data.phone_number : undefined,
      customerType: data.customer_type as AuthResponse["user"]["customerType"],
      firstName,
      lastName,
      businessName,
      kycStatus: normalizeKycStatus(
        data.kyc_status || data.customer_status || data.status || data.account_status
      ),
      kycLevel: typeof data.kyc_level === "string" ? data.kyc_level : undefined,
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(String(data.email || customerId))}`,
    },
    token,
    refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : "",
    expiresIn: toNumber(data.expires_in) ?? 900,
  });
}

function getStoredAuthToken(): string | undefined {
  if (typeof window === "undefined") return undefined;
  return localStorage.getItem("auth_token") || undefined;
}

function authHeaders(token?: string): HeadersInit {
  const authToken = token || getStoredAuthToken();
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

type RemittanceLogPayload = {
  transactionId: string;
  amount: number;
  currency?: string;
  fee?: number;
  paymentMethod: RemittancePaymentMethod;
  sender?: Record<string, unknown>;
  receiver?: Record<string, unknown>;
  receiverBank?: Record<string, unknown>;
  exchangeRate?: number | null;
  status?: string;
  statusCode?: number;
  receiptCode?: string;
  note?: string;
  platform?: "REMITTANCE_APP" | "WALLET_APP";
  metadata?: Record<string, unknown>;
};

function buildRemittanceLogPayload(
  transactionId: string,
  source: Record<string, unknown>,
  overrides: Partial<RemittanceLogPayload> = {}
): RemittanceLogPayload {
  const amount = toNumber(source.amount) ?? 0;
  const fee = toNumber(source.fee) ?? 0;
  const exchangeRate = toNumber(source.exchangeRate);
  const paymentMethod = normalizePaymentMethod(source.paymentMethod);
  const platform = "REMITTANCE_APP";

  return {
    transactionId,
    amount,
    currency: typeof source.currency === "string" ? source.currency : "USD",
    fee,
    paymentMethod,
    sender: {
      fullName: source.senderName,
      email: source.senderEmail,
      phone: source.senderPhone,
      walletPhone: source.senderWalletPhone,
      walletCountry: source.senderWalletCountry,
    },
    receiver: {
      fullName: source.recipientName,
      phone: source.recipientPhone,
      accountNumber: source.accountNumber,
    },
    receiverBank: {
      bankCode: source.bankCode,
      bankName: source.bankName,
      accountNumber: source.accountNumber,
      swiftCode: source.swiftCode,
      country: source.country ?? "ET",
      accountType: source.accountType,
      targetCurrency: source.targetCurrency ?? "ETB",
      targetAmount: toNumber(source.convertedAmount),
    },
    exchangeRate,
    platform,
    status: "initiated",
    statusCode: 100,
    note: "Transaction initiated",
    metadata: {
      referenceNumber: source.referenceNumber,
      settlementTime: source.settlementTime,
      recipientValidationStatus: source.recipientValidationStatus,
    },
    ...overrides,
  };
}

function extractBackendErrorMessage(payload: unknown, fallback: string): string {
  if (!isRecord(payload)) return fallback;

  if (typeof payload.message === "string") return payload.message;
  if (Array.isArray(payload.message) && payload.message.length > 0) {
    return payload.message.map(String).join(", ");
  }
  if (typeof payload.error === "string") return payload.error;
  if (isRecord(payload.error) && typeof payload.error.message === "string") {
    return payload.error.message;
  }

  return fallback;
}

async function recordRemittanceTransaction(
  payload: RemittanceLogPayload
): Promise<ApiResponse<{ compliance_status?: string; metadata?: Record<string, unknown> }> | null> {
  return requestBackend<{ compliance_status?: string; metadata?: Record<string, unknown> }>("/transactions/remittance/log", {
    method: "POST",
    body: JSON.stringify(payload),
  }).catch(() => null);
}

async function updateRemittanceTransactionStatus(
  transactionId: string,
  payload: {
    status: string;
    statusCode?: number;
    receiptCode?: string;
    note?: string;
    platform?: "REMITTANCE_APP" | "WALLET_APP";
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  await requestBackend(`/transactions/remittance/${transactionId}/status`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  }).catch(() => null);
}

export const apiClient = {
  // Authentication APIs
  auth: {
    // Signup with email, fullname, password
    async register(data: RegisterRequest): Promise<ApiResponse<AuthResponse>> {
      const [firstName, ...lastNameParts] = data.fullName.trim().split(/\s+/);
      const backendResponse = await requestBackend<any>("/onboarding/register", {
        method: "POST",
        body: JSON.stringify({
          email: data.email,
          password: data.password,
          customer_type: "individual",
          first_name: firstName || data.fullName,
          last_name: lastNameParts.join(" "),
        }),
      });
      if (backendResponse?.success) {
        const loginBackendResponse = await requestBackend<any>("/auth/customer/login", {
            method: "POST",
            body: JSON.stringify({ email: data.email, password: data.password }),
          });
        const loginResponse = normalizeCustomerAuthResponse(loginBackendResponse);
        if (loginResponse) return loginResponse;

        return createErrorResponse(
          loginBackendResponse?.error?.code || "AUTH_LOGIN_AFTER_REGISTER_FAILED",
          loginBackendResponse?.error?.message ||
            "Registration succeeded, but the customer session could not be created.",
          loginBackendResponse?.error?.details
        );
      }

      if (backendResponse) {
        return createErrorResponse(
          backendResponse.error?.code || "AUTH_REGISTER_FAILED",
          backendResponse.error?.message || "Registration failed",
          backendResponse.error?.details
        );
      }

      return createErrorResponse(
        "AUTH_BACKEND_UNAVAILABLE",
        "Registration service is unavailable. Please make sure the IAM service is running."
      );
    },

    async login(data: LoginRequest): Promise<ApiResponse<AuthResponse>> {
      const customerLoginBackendResponse = await requestBackend<any>("/auth/customer/login", {
          method: "POST",
          body: JSON.stringify(data),
        });
      const customerBackendResponse = normalizeCustomerAuthResponse(customerLoginBackendResponse);
      if (customerBackendResponse) {
        return customerBackendResponse;
      }

      return await requestBackend<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    // Google SSO Simulation
    async googleLogin(): Promise<ApiResponse<AuthResponse>> {
      const backendResponse = await requestBackend<AuthResponse>("/auth/google-login", {
        method: "POST",
      });
      if (
        shouldUseBackendResponse(backendResponse) &&
        hasAuthResponseShape(backendResponse.data)
      ) {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(1200);
      const googleUser: any = {
        id: "google_123",
        name: "Google User",
        email: "google.user@gmail.com",
        kycStatus: "approved",
        avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=google",
      };
      const token = `mock_token_google_${generateId()}`;
      return createResponse<AuthResponse>({
        user: googleUser,
        token,
        refreshToken: `refresh_${token}`,
        expiresIn: 3600 * 24 * 7,
      });
    },

    async sendOTP(email: string): Promise<ApiResponse<{ message: string; code?: string }>> {
      const backendResponse = await requestBackend<{ message: string; code?: string }>(
        "/auth/otp/send",
        {
          method: "POST",
          body: JSON.stringify({ email }),
        }
      );      if (shouldUseBackendResponse(backendResponse)) {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(400);
      const code = generateOtpCode();
      const otpMap = getOTPStorage();
      otpMap.set(email, { code, expiresAt: Date.now() + 5 * 60 * 1000 });
      setOTPStorage(otpMap);
      console.log(`[Remittance App] OTP for ${email}: ${code}`);
      return createResponse({ message: "OTP sent successfully", code });
    },

    async verifyOTP(data: OTPRequest): Promise<ApiResponse<{ verified: boolean; token?: string; user?: any }>> {
      const backendResponse = await requestBackend<{
        verified: boolean;
        token?: string;
        user?: any;
      }>("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify(data),
      });
      if (shouldUseBackendResponse(backendResponse)) {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(300);
      const otpMap = getOTPStorage();
      const stored = otpMap.get(data.email);
      if (!stored || stored.expiresAt < Date.now() || stored.code !== data.code) {
        return createErrorResponse("AUTH_003", "Invalid or expired OTP");
      }
      otpMap.delete(data.email);
      setOTPStorage(otpMap);
      return createResponse({ verified: true });
    },

    async resetPassword(data: { email: string; otp: string; newPassword: string; confirmPassword?: string }): Promise<ApiResponse<{ message: string }>> {
      const backendResponse = await requestBackend<{
        message: string;
      }>("/auth/customer/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: data.email,
          reset_token: data.otp,
          new_password: data.newPassword,
          confirm_password: data.confirmPassword ?? data.newPassword,
        }),
      });
      if (shouldUseBackendResponse(backendResponse)) {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(300);

      const otpMap = getOTPStorage();
      const otpData = otpMap.get(data.email);
      if (otpData && otpData.expiresAt > Date.now() && otpData.code === data.otp) {
        otpMap.delete(data.email);
        setOTPStorage(otpMap);
        return createResponse({ message: "Password reset successfully" });
      }

      return createErrorResponse("AUTH_004", "Invalid or expired OTP");
    },

    async forgotPassword(email: string): Promise<ApiResponse<{ message: string; sessionToken?: string; expiresIn?: number; generatedOtp?: string }>> {
      const backendResponse = await requestBackend<{
        message: string;
        sessionToken?: string;
        expiresIn?: number;
        generatedOtp?: string;
      }>("/auth/customer/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (shouldUseBackendResponse(backendResponse)) {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(400);
      const sessionToken = `session_${generateId()}`;
      const otpCode = generateOtpCode();

      const otpMap = getOTPStorage();
      otpMap.set(email, { code: otpCode, expiresAt: Date.now() + 10 * 60 * 1000 });
      setOTPStorage(otpMap);

      console.log(`[Remittance App] Password reset OTP for ${email}: ${otpCode}`);

      return createResponse({
        message: "Password reset OTP sent successfully",
        sessionToken,
        expiresIn: 600,
        ...(process.env.NODE_ENV === 'development' && { generatedOtp: otpCode })
      });
    },
  },

  onboarding: {
    async verifyEmail(email: string): Promise<ApiResponse<{ message: string; otp?: string }>> {
      const backendResponse = await requestBackend<{ message: string; otp?: string }>("/onboarding/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (backendResponse !== null) {
        if (backendResponse.success) return backendResponse;

        const msg = (backendResponse.error?.message || "").toLowerCase();
        if (msg.includes("already verified")) {
          return createResponse({ message: "Email is already verified" });
        }

        if (backendResponse.error?.code !== "HTTP_404" && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
          return backendResponse;
        }
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      const code = generateOtpCode();
      const otpMap = getOTPStorage();
      otpMap.set(email, { code, expiresAt: Date.now() + 10 * 60 * 1000 });
      setOTPStorage(otpMap);

      return createResponse({
        message: "Verification code sent",
      });
    },

    async verifyEmailOtp(email: string, otp: string): Promise<ApiResponse<{ message: string; verified: boolean }>> {
      const backendResponse = await requestBackend<{ message: string; verified?: boolean }>("/onboarding/verify-email", {
        method: "POST",
        body: JSON.stringify({ email, otp }),
      });
      if (backendResponse !== null) {
        if (backendResponse.success) {
          return createResponse({
            message: (backendResponse.data as any)?.message || "Email verified successfully",
            verified: true,
          });
        }

        const msg = (backendResponse.error?.message || "").toLowerCase();
        if (msg.includes("already verified")) {
          return createResponse({ message: "Email is already verified", verified: true });
        }

        if (backendResponse.error?.code !== "HTTP_404" && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
          return backendResponse as ApiResponse<{ message: string; verified: boolean }>;
        }
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      const otpMap = getOTPStorage();
      const stored = otpMap.get(email);
      if (!stored || stored.expiresAt < Date.now()) {
        return createErrorResponse("OTP_EXPIRED", "OTP has expired. Please request a new one.");
      }
      if (stored.code !== otp) {
        return createErrorResponse("OTP_INVALID", "Invalid OTP. Please try again.");
      }
      otpMap.delete(email);
      setOTPStorage(otpMap);

      const user = getStorage().users.find(u => u.email === email);
      if (user) {
        const onboarding = getCustomerOnboarding(user.id);
        onboarding.email_verified = true;
        if (onboarding.current_step === 1) onboarding.current_step = 2;
        saveStorage();
      }

      return createResponse({ message: "Email verified successfully", verified: true });
    },

    async resendEmailOtp(email: string): Promise<ApiResponse<{ message: string }>> {
      const backendResponse = await requestBackend<{ message: string }>("/onboarding/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (backendResponse !== null) {
        if (backendResponse.success) return backendResponse;
        if (backendResponse.error?.code !== "HTTP_404" && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
          return backendResponse;
        }
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      const code = generateOtpCode();
      const otpMap = getOTPStorage();
      otpMap.set(email, { code, expiresAt: Date.now() + 10 * 60 * 1000 });
      setOTPStorage(otpMap);

      return createResponse({
        message: "A new verification code has been sent to your email.",
      });
    },

    async getSnapshot(customerId: string, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/snapshot`, {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async getProgress(customerId: string, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/progress`, {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async getStatus(customerId: string, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/status`, {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async getEmail(customerId: string, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/email`, {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async getIdentity(customerId: string, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/identity`, {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async getAddress(customerId: string, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/address`, {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async getSubmission(customerId: string, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/submission`, {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async getDocuments(customerId: string, token?: string): Promise<ApiResponse<any[]>> {
      return await requestBackend<any[]>(`/onboarding/${customerId}/documents`, {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async getDocumentFile(customerId: string, token: string | undefined, documentId: string): Promise<ApiResponse<Blob>> {
      return requestBackendBlob(`/onboarding/${customerId}/documents/${documentId}/file`, token);
    },

    async submitKyc(customerId: string, token: string | undefined, data: Record<string, unknown>): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/kyc`, {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify(data),
      });
    },

    async updateKyc(customerId: string, token: string | undefined, data: Record<string, unknown>): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/kyc`, {
        method: "PATCH",
        headers: authHeaders(token),
        body: JSON.stringify(data),
      });
    },

    async addAddress(customerId: string, token: string | undefined, data: Record<string, unknown>): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/address`, {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify(data),
      });
    },

    async updateAddress(customerId: string, token: string | undefined, data: Record<string, unknown>): Promise<ApiResponse<any>> {
      return await requestBackend<any>(`/onboarding/${customerId}/address`, {
        method: "PATCH",
        headers: authHeaders(token),
        body: JSON.stringify(data),
      });
    },

    /**
     * CIP pre-check (idempotent, no side effects).
     * Used by the FE review step (step 5) to surface CIP errors
     * before the user commits to the final submit.
     */
    async precheckKyc(
      customerId: string,
      token: string | undefined
    ): Promise<ApiResponse<{ ok: boolean; errors: string[] }>> {
      return await requestBackend<{ ok: boolean; errors: string[] }>(
        `/onboarding/${customerId}/precheck`,
        {
          method: "GET",
          headers: authHeaders(token),
        }
      );
    },

    /**
     * Final KYC submit for review (idempotent).
     * The server runs the CIP gate authoritatively. If it fails,
     * the response is a 400 with the same `errors` array shape.
     */
    async submitKycForReview(
      customerId: string,
      token: string | undefined
    ): Promise<
      ApiResponse<{
        success: true;
        submitted_at: string;
        reference: string;
        already_submitted: boolean;
      }>
    > {
      return await requestBackend<{
        success: true;
        submitted_at: string;
        reference: string;
        already_submitted: boolean;
      }>(`/onboarding/${customerId}/submit`, {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify({}),
      });
    },

    async uploadDocument(
      customerId: string,
      token: string | undefined,
      data: {
        documentType: string;
        documentSide?: string;
        description?: string;
        file: File;
      }
    ): Promise<ApiResponse<any>> {
      const formData = new FormData();
      formData.append("document_type", data.documentType);
      if (data.documentSide) formData.append("document_side", data.documentSide);
      if (data.description) formData.append("description", data.description);
      formData.append("document", data.file);

      return await requestBackend<any>(`/onboarding/${customerId}/documents`, {
        method: "POST",
        headers: authHeaders(token),
        body: formData,
      });
    },

    async deleteDocument(
      customerId: string,
      token: string | undefined,
      documentId: string
    ): Promise<ApiResponse<{ message: string }>> {
      return await requestBackend<{ message: string }>(
        `/onboarding/${customerId}/documents/${documentId}`,
        { method: "DELETE", headers: authHeaders(token) }
      );
    },
  },

  customer: {
    async getProfile(token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>("/customers/profile", {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async updateProfile(data: any, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>("/customers/profile", {
        method: "PATCH",
        headers: authHeaders(token),
        body: JSON.stringify(data),
      });
    },

    async changePassword(data: any, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>("/auth/customer/change-password", {
        method: "POST",
        headers: authHeaders(token),
        body: JSON.stringify(data),
      });
    },

    async getStatus(token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>("/customers/status", {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async getLimits(token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>("/customers/limits", {
        method: "GET",
        headers: authHeaders(token),
      });
    },

    async validateTransaction(amount_usd: number, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>("/customers/transactions/validate", {
        method: "POST",
        body: JSON.stringify({ amount_usd }),
        headers: authHeaders(token),
      });
    },

    async recordTransaction(
      amount_usd: number,
      transaction_ref?: string,
      token?: string,
      travelRule?: {
        sender_address?: string;
        recipient_name?: string;
        recipient_address?: string;
        recipient_account?: string;
        destination_country?: string;
      }
    ): Promise<ApiResponse<any>> {
      return await requestBackend<any>("/customers/transactions/record", {
        method: "POST",
        body: JSON.stringify({ amount_usd, transaction_ref, ...travelRule }),
        headers: authHeaders(token),
      });
    },

    async screenBeneficiary(name: string, country?: string, token?: string): Promise<ApiResponse<{
      status: "clear" | "potential_match" | "confirmed_match";
      score: number;
      matched_entries: Array<{ id: number; name: string; programs: string[] }>;
    }>> {
      return await requestBackend<any>("/compliance/ofac/screen-name", {
        method: "POST",
        body: JSON.stringify({ name, country }),
        headers: authHeaders(token),
      });
    },

    async reportError(dto: {
      transaction_ref?: string;
      error_type: string;
      description: string;
    }, token?: string): Promise<ApiResponse<any>> {
      return await requestBackend<any>("/compliance/error-resolution", {
        method: "POST",
        body: JSON.stringify(dto),
        headers: authHeaders(token),
      });
    },

    disclosures: {
      async create(data: {
        send_amount_usd: number;
        exchange_rate: number;
        destination_currency: string;
        destination_country: string;
        fees_usd: number;
        taxes_usd?: number;
        transfer_amount_foreign?: number;
      }, token?: string): Promise<ApiResponse<any>> {
        return await requestBackend<any>("/compliance/disclosures", {
          method: "POST",
          body: JSON.stringify(data),
          headers: authHeaders(token),
        });
      },

      async acknowledge(disclosureToken: string, token?: string): Promise<ApiResponse<any>> {
        return await requestBackend<any>(`/compliance/disclosures/${disclosureToken}/acknowledge`, {
          method: "POST",
          headers: authHeaders(token),
        });
      },

      async cancel(disclosureToken: string, token?: string): Promise<ApiResponse<any>> {
        return await requestBackend<any>(`/compliance/disclosures/${disclosureToken}/cancel`, {
          method: "POST",
          headers: authHeaders(token),
        });
      },

      async complete(disclosureToken: string, transactionRef: string, token?: string): Promise<ApiResponse<any>> {
        return await requestBackend<any>(`/compliance/disclosures/${disclosureToken}/complete`, {
          method: "POST",
          body: JSON.stringify({ transaction_ref: transactionRef }),
          headers: authHeaders(token),
        });
      },
    },
  },

  // Send Money flow APIs
  sendMoney: {
    async verifyAirxWalletAccount(
      phone: string,
      walletCountry: AirxWalletCountry
    ): Promise<
      ApiResponse<{
        walletPhone: string;
        walletCountry: AirxWalletCountry;
        walletLabel: string;
        accountHolder: string;
      }>
    > {
      const backendResponse = await requestBackend<{
        walletPhone: string;
        walletCountry: AirxWalletCountry;
        walletLabel: string;
        accountHolder: string;
      }>("/send/airx-wallet/verify-account", {
        method: "POST",
        body: JSON.stringify({ phone, walletCountry }),
      });
      if (
        shouldUseBackendResponse(backendResponse) &&
        isRecord(backendResponse.data) &&
        typeof backendResponse.data.walletPhone === "string" &&
        typeof backendResponse.data.walletCountry === "string"
      ) {
        return backendResponse as ApiResponse<{
          walletPhone: string;
          walletCountry: AirxWalletCountry;
          walletLabel: string;
          accountHolder: string;
        }>;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(220);
      const normalizedPhone = normalizePhoneByCountry(phone, walletCountry);
      if (!normalizedPhone) {
        return createErrorResponse(
          "WALLET_PHONE_INVALID",
          "Enter a valid AirX wallet phone number for the selected country"
        );
      }

      return createResponse({
        walletPhone: normalizedPhone,
        walletCountry,
        walletLabel: AIRX_WALLET_COUNTRY_CONFIG[walletCountry].walletLabel,
        accountHolder: getStorage().users[0]?.name || "AirX User",
      });
    },

    async getBanks(): Promise<ApiResponse<any[]>> {
      const backendResponse = await requestBackend<any[]>("/send/banks", {
        method: "GET",
      });
      if (
        shouldUseBackendResponse(backendResponse) &&
        Array.isArray(backendResponse.data) &&
        backendResponse.data.length > 0
      ) {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(300);
      const { ETHIOPIAN_BANKS } = await import("./mock-data");
      try {
        const liveBankRates = await getBankExchangeRates();
        return createResponse(
          ETHIOPIAN_BANKS.map((bank) => ({
            ...bank,
            exchangeRate: toNumber(liveBankRates[bank.code]?.usdToEtb) ?? bank.exchangeRate,
            lastUpdated: liveBankRates[bank.code]?.lastUpdate?.toISOString(),
          }))
        );
      } catch {
        return createResponse(
          ETHIOPIAN_BANKS.map((bank) => ({
            ...bank,
            exchangeRate: bank.exchangeRate,
            lastUpdated: undefined,
          }))
        );
      }
    },

    async validateRecipient(token: string | undefined, data: any): Promise<ApiResponse<any>> {
      const inputValidation = validateRecipientIdentifier(
        String(data.accountNumber || ""),
        data.accountType
      );
      if (!inputValidation.isValid) {
        const messageMap: Record<string, string> = {
          recipientPleaseEnterAccount: "Please enter account number or phone",
          recipientPhoneDigitsOnly: "Phone number must contain digits only",
          recipientAccountDigitsOnly: "Account number must contain digits only",
          recipientPhoneLengthInvalid: "Phone number must be 10, 12, or 13 digits long",
          recipientAccountLengthInvalid: "Account number must be 4 to 13 digits long",
        };

        return createErrorResponse(
          "RECIPIENT_VALIDATION_FAILED",
          messageMap[inputValidation.errorKey || "recipientPleaseEnterAccount"] ||
            "Recipient validation failed",
          { field: "accountNumber", reason: inputValidation.errorKey }
        );
      }

      const backendResponse = await requestBackend<any>("/send/validate-recipient", {
        method: "POST",
        body: JSON.stringify({
          ...data,
          accountNumber: inputValidation.sanitizedValue,
        }),
      }, token);
      if (backendResponse) {
        if (backendResponse.success && hasUsableData(backendResponse.data)) {
          return backendResponse;
        }
        if (!backendResponse.success && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
          return backendResponse;
        }
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(1800);
      const { ETHIOPIAN_BANKS, ETHIOPIAN_WALLETS, MOCK_RECEIVER_BANK_ACCOUNTS } = await import("./mock-data");
      const normalizedCode = (data.bankCode || "").toLowerCase();
      const bank = data.accountType === "bank"
        ? ETHIOPIAN_BANKS.find(b => b.code.toLowerCase() === normalizedCode)
        : ETHIOPIAN_WALLETS.find(w => w.code.toLowerCase() === normalizedCode);
      const mockAccount = MOCK_RECEIVER_BANK_ACCOUNTS.find(
        account =>
          account.accountNumber === inputValidation.sanitizedValue &&
          account.bankCode.toLowerCase() === normalizedCode
      );

      // Even if bank not found in mock, still return success with provided name
      return createResponse({
        success: true,
        accountNumber: inputValidation.sanitizedValue,
        bankCode: data.bankCode,
        bankName: bank?.name || data.bankCode,
        accountHolderName: mockAccount?.accountHolderName || data.recipientName || "Yonas Dereje",
        accountHolderPhone: mockAccount?.accountHolderPhone,
        mastercardEnabled: bank?.mastercardEnabled !== false,
        type: data.accountType,
        verified: true,
      });
    },

    async calculateFees(token: string | undefined, amount: number, currency: string, bankCode?: string): Promise<ApiResponse<any>> {
      const backendResponse = await requestBackend<any>("/send/calculate-fees", {
        method: "POST",
        body: JSON.stringify({ amount, currency, bankCode }),
      }, token);
      if (backendResponse?.success && isRecord(backendResponse.data)) {
        const backendData = backendResponse.data;
        const fee =
          toNumber(backendData.fee) ??
          toNumber(backendData.transferFee) ??
          toNumber(backendData.totalFee);

        if (fee !== null) {
          let exchangeRate =
            toNumber(backendData.exchangeRate) ??
            toNumber(backendData.rate) ??
            toNumber(backendData.fxRate);

          if (exchangeRate === null && bankCode) {
            try {
              exchangeRate = await fetchCurrentBankRate(
                "USD",
                "ETB",
                bankCode,
                "transactional_buying"
              );
            } catch {
              exchangeRate = null;
            }
          }

          if (exchangeRate === null) {
            if (!ENABLE_SAMPLE_FALLBACK) {
              return createErrorResponse("FX_RATE_UNAVAILABLE", "Live exchange rate is currently unavailable");
            }
            exchangeRate = currentExchangeRate.usdToEtb || 0;
          }

          const convertedAmount =
            toNumber(backendData.convertedAmount) ??
            toNumber(backendData.receivingAmount) ??
            amount * exchangeRate;

          const total = toNumber(backendData.total) ?? amount + fee;
          const settlementTime =
            typeof backendData.settlementTime === "string" &&
            backendData.settlementTime.trim()
              ? backendData.settlementTime
              : "Within 30 minutes";

          return createResponse({
            amount,
            fee,
            total,
            exchangeRate,
            convertedAmount,
            giftAmount: 0,
            giftPercentage: 0,
            totalReceivable: convertedAmount,
            settlementTime,
          });
        }
      }

      if (shouldUseBackendResponse(backendResponse)) {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(200);
      const { ETHIOPIAN_BANKS } = await import("./mock-data");
      const bank = ETHIOPIAN_BANKS.find(b => b.code === bankCode);
      let exchangeRate: number | null = null;

      if (bankCode) {
        try {
          exchangeRate = await fetchCurrentBankRate(
            "USD",
            "ETB",
            bankCode,
            "transactional_buying"
          );
        } catch {
          exchangeRate = null;
        }
      }

      if (exchangeRate === null || exchangeRate === 0) {
        exchangeRate = currentExchangeRate.usdToEtb || null;
      }

      // Final fallback: use the bank's own mock exchange rate
      if ((exchangeRate === null || exchangeRate === 0) && bank?.exchangeRate) {
        exchangeRate = bank.exchangeRate;
      }

      if (exchangeRate === null || exchangeRate === 0) {
        return createErrorResponse(
          "FX_RATE_UNAVAILABLE",
          "Live exchange rate is currently unavailable"
        );
      }

      const fee = amount > 100 ? amount * 0.01 : 2.99;
      const giftPercentage = bank?.giftPercentage ?? 0;
      const convertedAmount = amount * exchangeRate;
      const giftAmount = (convertedAmount * giftPercentage) / 100;

      return createResponse({
        amount,
        fee,
        total: amount + fee,
        exchangeRate,
        convertedAmount,
        giftAmount,
        giftPercentage,
        totalReceivable: convertedAmount + giftAmount,
        settlementTime: bank?.settlementTime ?? "Within 30 minutes",
      });
    },

    async initiate(token: string | undefined, data: any): Promise<ApiResponse<any>> {
      const backendResponse = await requestBackend<any>("/send/initiate", {
        method: "POST",
        body: JSON.stringify(data),
      }, token);
      if (backendResponse?.success && isRecord(backendResponse.data)) {
        const backendData = backendResponse.data;
        if (typeof backendData.transactionId === "string" && backendData.transactionId) {
          const complianceLog = await recordRemittanceTransaction(
            buildRemittanceLogPayload(backendData.transactionId, data, {
              status: "initiated",
              statusCode: 100,
              note: "Transaction initiated via backend send API",
            })
          );
          if (complianceLog?.data?.compliance_status === "BLOCKED") {
            return createErrorResponse(
              "COMPLIANCE_BLOCKED",
              "This transfer cannot proceed until compliance review is completed"
            );
          }
          return backendResponse;
        }
      }
      if (backendResponse && !backendResponse.success && backendResponse.error?.code !== "HTTP_404" && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(600);
      const paymentMethod = normalizePaymentMethod(data.paymentMethod);
      const transactionId = generateId();
      const newTx = {
        id: transactionId,
        ...data,
        paymentMethod,
        status: "pending",
        paymentStatus: "pending",
        date: new Date().toISOString(),
        referenceNumber: generateReferenceNumber(),
      };
      getStorage().transactions.unshift(newTx);
      saveStorage();

      // Store OTP for this transaction
      const otpMap = getOTPStorage();
      const code = generateOtpCode();
      otpMap.set(`txn_${transactionId}`, { code, expiresAt: Date.now() + 10 * 60 * 1000 });
      setOTPStorage(otpMap);
      if (process.env.NODE_ENV !== "production") {
        console.log(`[Remittance App] Transaction OTP for ${transactionId}: ${code}`);
      }

      const complianceLog = await recordRemittanceTransaction(
        buildRemittanceLogPayload(transactionId, newTx as Record<string, unknown>, {
          status: "otp_sent",
          statusCode: 102,
          note: "Transaction initiated and OTP issued",
        })
      );
      if (complianceLog?.data?.compliance_status === "BLOCKED") {
        return createErrorResponse(
          "COMPLIANCE_BLOCKED",
          "This transfer cannot proceed until compliance review is completed"
        );
      }

      return createResponse({
        transactionId,
        requiresOTP: true,
        requiresPaymentGateway: isCardPaymentMethod(paymentMethod),
        paymentMethod,
        complianceStatus: complianceLog?.data?.compliance_status,
        compliance: complianceLog?.data?.metadata?.compliance,
      });
    },

    async confirm(token: string | undefined, transactionId: string, otp: string): Promise<ApiResponse<any>> {
      const backendResponse = await requestBackend<any>("/send/confirm", {
        method: "POST",
        body: JSON.stringify({ transactionId, otp }),
      }, token);
      if (backendResponse?.success && isRecord(backendResponse.data)) {
        const backendData = backendResponse.data;
        if (typeof backendData.nextStep === "string" && backendData.nextStep) {
          await updateRemittanceTransactionStatus(transactionId, {
            status: "otp_verified",
            statusCode: 200,
            note: "Transaction OTP verified",
            platform: "REMITTANCE_APP",
            metadata: {
              nextStep: backendData.nextStep,
              paymentMethod: backendData.paymentMethod,
            },
          });
          return backendResponse;
        }
      }
      if (backendResponse && !backendResponse.success && backendResponse.error?.code !== "HTTP_404" && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(600);
      const otpMap = getOTPStorage();
      const stored = otpMap.get(`txn_${transactionId}`);
      if (!stored || stored.code !== otp) return createErrorResponse("OTP_INVALID", "Invalid OTP");

      const txIndex = getStorage().transactions.findIndex(t => t.id === transactionId);
      if (txIndex === -1) {
        return createErrorResponse("TRANSACTION_NOT_FOUND", "Transaction not found");
      }
      const tx = getStorage().transactions[txIndex];

      const paymentMethod = normalizePaymentMethod(tx.paymentMethod);

      if (isCardPaymentMethod(paymentMethod)) {
        const gatewayPath = `/send/payment-gateway?transactionId=${transactionId}&method=${paymentMethod}`;
        await updateRemittanceTransactionStatus(transactionId, {
          status: "otp_verified",
          statusCode: 200,
          note: "Transaction OTP verified, routing to card gateway",
          platform: "REMITTANCE_APP",
          metadata: { nextStep: "payment_gateway", paymentMethod },
        });
        return createResponse({
          verified: true,
          nextStep: "payment_gateway",
          paymentGatewayUrl: gatewayPath,
          paymentMethod,
        });
      }

      if (isWalletPaymentMethod(paymentMethod)) {
        getStorage().transactions[txIndex].paymentStatus = "pending";
        getStorage().transactions[txIndex].status = "pending";
        const checkoutPath = `/send/airx-checkout?transactionId=${transactionId}&method=${paymentMethod}`;
        await updateRemittanceTransactionStatus(transactionId, {
          status: "otp_verified",
          statusCode: 200,
          note: "Transaction OTP verified, routing to AirX checkout",
          platform: "REMITTANCE_APP",
          metadata: { nextStep: "airx_wallet_checkout", paymentMethod },
        });
        return createResponse({
          verified: true,
          nextStep: "airx_wallet_checkout",
          checkoutUrl: checkoutPath,
          paymentMethod,
        });
      }

      // Non-card fallback
      await updateRemittanceTransactionStatus(transactionId, {
        status: "otp_verified",
        statusCode: 200,
        note: "Transaction OTP verified",
      });
      return createResponse({
        verified: true,
        nextStep: "completed",
        paymentMethod,
      });
    },

    async resendOTP(
      transactionId: string,
      token?: string,
      channel?: "sms" | "email"
    ): Promise<ApiResponse<{ message: string; code: string }>> {
      const backendResponse = await requestBackend<{ message: string; code: string }>(
        "/send/resend-otp",
        {
          method: "POST",
          body: JSON.stringify({ transactionId, ...(channel ? { channel } : {}) }),
        },
        token
      );
      if (shouldUseBackendResponse(backendResponse)) {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(300);

      const txIndex = getStorage().transactions.findIndex((t) => t.id === transactionId);
      if (txIndex === -1) {
        return createErrorResponse("TRANSACTION_NOT_FOUND", "Transaction not found");
      }

      const otpMap = getOTPStorage();
      const code = generateOtpCode();
      otpMap.set(`txn_${transactionId}`, {
        code,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });
      setOTPStorage(otpMap);
      if (process.env.NODE_ENV !== "production") {
        console.log(`[Remittance App] Resent transaction OTP for ${transactionId}: ${code}`);
      }

      await updateRemittanceTransactionStatus(transactionId, {
        status: "otp_resent",
        statusCode: 103,
        note: "Transaction OTP resent",
      });
      saveStorage();

      return createResponse({
        message: "OTP resent successfully",
        code,
      });
    },

    async processPaymentGateway(transactionId: string): Promise<ApiResponse<any>> {
      const backendResponse = await requestBackend<any>("/send/payment-gateway", {
        method: "POST",
        body: JSON.stringify({ transactionId }),
      });
      if (backendResponse) {
        if (backendResponse.success && hasUsableData(backendResponse.data)) {
          await updateRemittanceTransactionStatus(transactionId, {
            status: "gateway_authorized",
            statusCode: 210,
            note: "Card payment authorized by payment gateway",
            platform: "REMITTANCE_APP",
            metadata: {
              gatewayResponse: backendResponse.data as Record<string, unknown>,
            },
          });
          return backendResponse;
        }
        // Only return backend error if it's a real business error (not 404 or connection failure)
        if (!backendResponse.success && backendResponse.error?.code !== "HTTP_404" && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
          return backendResponse;
        }
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(2500);
      const txIndex = getStorage().transactions.findIndex(t => t.id === transactionId);
      if (txIndex === -1) {
        return createErrorResponse("TRANSACTION_NOT_FOUND", "Transaction not found");
      }
      const transaction = getStorage().transactions[txIndex];
      const paymentMethod = normalizePaymentMethod(transaction.paymentMethod);
      if (!isCardPaymentMethod(paymentMethod)) {
        return createErrorResponse(
          "PAYMENT_METHOD_INVALID",
          "Payment gateway is only available for card-based transfers"
        );
      }

      const referencePrefix = paymentMethod === "visa" ? "VS" : "MC";
      const cardRef = `${referencePrefix}${Date.now()}`;
      getStorage().transactions[txIndex].mastercardRef = cardRef;
      getStorage().transactions[txIndex].paymentStatus = "authorized";
      getStorage().transactions[txIndex].status = "processing";
      await updateRemittanceTransactionStatus(transactionId, {
        status: "gateway_authorized",
        statusCode: 210,
        note: "Card payment authorized by simulated gateway",
        platform: "REMITTANCE_APP",
        metadata: {
          paymentMethod,
          gatewayReference: cardRef,
        },
      });
      saveStorage();
      return createResponse({
        status: "authorized",
        mastercardRef: cardRef,
        paymentMethod,
        transactionId,
      });
    },

    async processACH(
      transactionId: string,
      achData: {
        routingNumber: string;
        accountNumber: string;
        accountType: "checking" | "savings";
        accountHolderName: string;
      }
    ): Promise<ApiResponse<any>> {
      const backendResponse = await requestBackend<any>("/send/ach", {
        method: "POST",
        body: JSON.stringify({ transactionId, ...achData }),
      });
      if (backendResponse) {
        if (backendResponse.success && hasUsableData(backendResponse.data)) {
          await updateRemittanceTransactionStatus(transactionId, {
            status: "ach_authorized",
            statusCode: 215,
            note: "ACH bank transfer authorized",
            platform: "REMITTANCE_APP",
            metadata: { achData: { routingNumber: achData.routingNumber, accountType: achData.accountType } },
          });
          return backendResponse;
        }
        if (!backendResponse.success && backendResponse.error?.code !== "HTTP_404" && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
          return backendResponse;
        }
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(2000);

      // ABA routing number checksum validation
      const routing = achData.routingNumber.replace(/\D/g, "");
      if (routing.length !== 9) {
        return createErrorResponse("ACH_ROUTING_INVALID", "Routing number must be 9 digits");
      }
      const weights = [3, 7, 1, 3, 7, 1, 3, 7, 1];
      const checksum = routing.split("").reduce((sum, d, i) => sum + parseInt(d) * weights[i], 0);
      if (checksum % 10 !== 0) {
        return createErrorResponse("ACH_ROUTING_INVALID", "Invalid ABA routing number");
      }

      const txIndex = getStorage().transactions.findIndex((t) => t.id === transactionId);
      if (txIndex === -1) {
        return createErrorResponse("TRANSACTION_NOT_FOUND", "Transaction not found");
      }

      const achRef = `ACH${Date.now()}`;
      getStorage().transactions[txIndex].paymentStatus = "authorized";
      getStorage().transactions[txIndex].status = "processing";
      getStorage().transactions[txIndex].achRef = achRef;
      getStorage().transactions[txIndex].achRoutingNumber = routing;
      getStorage().transactions[txIndex].achAccountType = achData.accountType;

      await updateRemittanceTransactionStatus(transactionId, {
        status: "ach_authorized",
        statusCode: 215,
        note: "ACH bank transfer authorized",
        platform: "REMITTANCE_APP",
        metadata: { achRef, routingNumber: routing, accountType: achData.accountType },
      });
      saveStorage();

      return createResponse({
        status: "authorized",
        achRef,
        paymentMethod: "ach",
        transactionId,
        estimatedSettlement: "1-2 business days",
      });
    },

    async getTransactionStatus(transactionId: string, token?: string): Promise<ApiResponse<{
      status: string;
      statusCode: number;
      paymentMethod: string;
      amount: number;
      updatedAt: string;
      note?: string;
    }>> {
      const backendResponse = await requestBackend<any>(`/send/status/${transactionId}`, {
        method: "GET",
        headers: authHeaders(token),
      });
      if (shouldUseBackendResponse(backendResponse)) {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(200);
      const tx = getStorage().transactions.find((t) => t.id === transactionId);
      if (!tx) {
        return createErrorResponse("TRANSACTION_NOT_FOUND", "Transaction not found");
      }
      return createResponse({
        status: tx.status || "pending",
        statusCode: tx.statusCode ?? 100,
        paymentMethod: normalizePaymentMethod(tx.paymentMethod),
        amount: toNumber(tx.amount) ?? 0,
        updatedAt: tx.updatedAt || new Date().toISOString(),
        note: tx.note,
      });
    },

    async sendAirxWalletPush(
      transactionId: string,
      senderPhone: string,
      senderWalletCountry: AirxWalletCountry
    ): Promise<ApiResponse<{ message: string; code: string; recipient: string }>> {
      const backendResponse = await requestBackend<{ message: string; code: string }>(
        "/send/airx-wallet/push",
        {
          method: "POST",
          body: JSON.stringify({ transactionId, senderPhone, senderWalletCountry }),
        }
      );
      if (
        shouldUseBackendResponse(backendResponse) &&
        isRecord(backendResponse.data) &&
        typeof backendResponse.data.message === "string" &&
        typeof backendResponse.data.code === "string"
      ) {
        return backendResponse as ApiResponse<{ message: string; code: string; recipient: string }>;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(300);
      const txIndex = getStorage().transactions.findIndex((t) => t.id === transactionId);
      if (txIndex === -1) {
        return createErrorResponse("TRANSACTION_NOT_FOUND", "Transaction not found");
      }

      const transaction = getStorage().transactions[txIndex];
      const paymentMethod = normalizePaymentMethod(transaction.paymentMethod);
      if (!isWalletPaymentMethod(paymentMethod)) {
        return createErrorResponse(
          "PAYMENT_METHOD_INVALID",
          "AirX OTP push is only available for wallet-funded transfers"
        );
      }
      const normalizedPhone = senderPhone.startsWith("+")
        ? senderPhone
        : normalizePhoneByCountry(senderPhone, senderWalletCountry);
      if (!normalizedPhone) {
        return createErrorResponse(
          "WALLET_PHONE_INVALID",
          "A verified AirX wallet phone is required before OTP notification"
        );
      }
      const code = generateOtpCode();
      const otpMap = getOTPStorage();
      otpMap.set(`${AIRX_WALLET_PUSH_PREFIX}${transactionId}`, {
        code,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      setOTPStorage(otpMap);
      getStorage().transactions[txIndex].paymentStatus = "pending";
      getStorage().transactions[txIndex].status = "pending";
      getStorage().transactions[txIndex].senderWalletPhone = normalizedPhone;
      getStorage().transactions[txIndex].senderWalletCountry = senderWalletCountry;

      const recipient =
        normalizedPhone ||
        getStorage().users[0]?.email ||
        "your registered AirX wallet";

      if (process.env.NODE_ENV !== "production") {
        console.log(`[Remittance App] AirX wallet push OTP for ${transactionId}: ${code}`);
      }

      await updateRemittanceTransactionStatus(transactionId, {
        status: "wallet_otp_sent",
        statusCode: 130,
        note: "AirX wallet OTP push sent to sender",
        platform: "REMITTANCE_APP",
        metadata: {
          senderWalletPhone: normalizedPhone,
          senderWalletCountry,
        },
      });
      saveStorage();

      return createResponse({
        message: "AirX wallet OTP notification sent",
        code,
        recipient,
      });
    },

    async processAirxWalletCheckout(transactionId: string, otp: string): Promise<ApiResponse<any>> {
      const backendResponse = await requestBackend<any>("/send/airx-wallet/checkout", {
        method: "POST",
        body: JSON.stringify({ transactionId, otp }),
      });
      if (
        shouldUseBackendResponse(backendResponse) &&
        isRecord(backendResponse.data) &&
        backendResponse.data.status === "authorized"
      ) {
        await updateRemittanceTransactionStatus(transactionId, {
          status: "wallet_authorized",
          statusCode: 220,
          note: "AirX wallet checkout authorized",
          platform: "REMITTANCE_APP",
          metadata: {
            walletResponse: backendResponse.data,
          },
        });
        saveStorage();
        return backendResponse;
      }
      if (backendResponse && !backendResponse.success && backendResponse.error?.code !== "HTTP_404" && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
        return backendResponse;
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(900);
      const txIndex = getStorage().transactions.findIndex((t) => t.id === transactionId);
      if (txIndex === -1) {
        return createErrorResponse("TRANSACTION_NOT_FOUND", "Transaction not found");
      }

      const transaction = getStorage().transactions[txIndex];
      const paymentMethod = normalizePaymentMethod(transaction.paymentMethod);
      if (!isWalletPaymentMethod(paymentMethod)) {
        return createErrorResponse(
          "PAYMENT_METHOD_INVALID",
          "AirX checkout is only available for wallet-funded transfers"
        );
      }

      const otpMap = getOTPStorage();
      const otpKey = `${AIRX_WALLET_PUSH_PREFIX}${transactionId}`;
      const storedPushOtp = otpMap.get(otpKey);
      if (!storedPushOtp || storedPushOtp.expiresAt < Date.now()) {
        return createErrorResponse("OTP_EXPIRED", "Wallet OTP push expired. Request a new code.");
      }
      if (storedPushOtp.code !== otp) {
        return createErrorResponse("OTP_INVALID", "Invalid AirX wallet OTP");
      }

      const amount = toNumber(transaction.amount) ?? 0;
      const fee = toNumber(transaction.fee) ?? 0;
      const totalDebit = amount + fee;
      const availableUsd = getStorage().walletBalances.usd ?? 0;
      if (availableUsd < totalDebit) {
        return createErrorResponse("INSUFFICIENT_BALANCE", "Insufficient AirX wallet USD balance");
      }

      getStorage().walletBalances.usd = Number((availableUsd - totalDebit).toFixed(2));
      getStorage().transactions[txIndex].paymentStatus = "authorized";
      getStorage().transactions[txIndex].status = "processing";
      getStorage().transactions[txIndex].airxWalletRef = `AXW${Date.now()}`;
      getStorage().transactions[txIndex].senderDebitAmount = totalDebit;
      getStorage().transactions[txIndex].senderRemainingUsdBalance = getStorage().walletBalances.usd;
      otpMap.delete(otpKey);
      setOTPStorage(otpMap);

      await updateRemittanceTransactionStatus(transactionId, {
        status: "wallet_authorized",
        statusCode: 220,
        note: "AirX wallet OTP verified and sender account debited",
        platform: "REMITTANCE_APP",
        metadata: {
          walletRef: getStorage().transactions[txIndex].airxWalletRef,
          senderDebitAmount: totalDebit,
          remainingBalanceUsd: getStorage().walletBalances.usd,
        },
      });

      return createResponse({
        status: "authorized",
        paymentMethod,
        walletRef: getStorage().transactions[txIndex].airxWalletRef,
        senderDebitAmount: totalDebit,
        remainingBalanceUsd: getStorage().walletBalances.usd,
      });
    },

    async finalizeTransaction(
      data: {
        transactionId: string;
        amount: number;
        fee: number;
        paymentMethod: RemittancePaymentMethod;
        exchangeRate: number;
        etbAmount: number;
        bankData?: Record<string, unknown>;
        recipient?: Record<string, unknown>;
        receiptCode?: string;
        senderName?: string;
      },
      token?: string
    ): Promise<ApiResponse<any>> {
      const payload = buildRemittanceLogPayload(data.transactionId, {
        amount: data.amount,
        fee: data.fee,
        paymentMethod: data.paymentMethod,
        exchangeRate: data.exchangeRate,
        convertedAmount: data.etbAmount,
        bankCode: data.bankData?.bankCode,
        bankName: data.bankData?.bankName,
        accountNumber: data.bankData?.accountNumber,
        accountHolderName: data.bankData?.accountHolderName,
        recipientName: data.recipient?.name,
        recipientPhone: data.recipient?.phone,
        senderName: data.senderName,
        country: "ET",
        targetCurrency: "ETB",
      }, {
        status: "completed",
        statusCode: 300,
        receiptCode: data.receiptCode,
        note: "Transfer completed",
        platform: "REMITTANCE_APP",
      });
      return requestBackend<any>("/transactions/remittance/log", {
        method: "POST",
        body: JSON.stringify(payload),
      }, token).catch(() => createErrorResponse("FINALIZE_FAILED", "Could not finalize transaction record"));
    },

    async disburse(transactionId: string): Promise<ApiResponse<any>> {
      const backendResponse = await requestBackend<any>("/send/disburse", {
        method: "POST",
        body: JSON.stringify({ transactionId }),
      });
      if (backendResponse) {
        if (backendResponse.success && hasUsableData(backendResponse.data)) {
          await updateRemittanceTransactionStatus(transactionId, {
            status: "completed",
            statusCode: 300,
            note: "Disbursement completed",
            platform: "REMITTANCE_APP",
            metadata: {
              disbursementResponse: backendResponse.data as Record<string, unknown>,
            },
          });
          return backendResponse;
        }
        // Only return backend error if it's a real business error (not 404 or connection failure)
        if (!backendResponse.success && backendResponse.error?.code !== "HTTP_404" && backendResponse.error?.code !== "BACKEND_UNAVAILABLE") {
          return backendResponse;
        }
      }

      if (!ENABLE_SAMPLE_FALLBACK) return serverOnlyResponse(backendResponse);
      await delay(1500);
      const txIndex = getStorage().transactions.findIndex(t => t.id === transactionId);
      if (txIndex === -1) {
        return createErrorResponse("TRANSACTION_NOT_FOUND", "Transaction not found");
      }
      const transaction = getStorage().transactions[txIndex];
      const paymentMethod = normalizePaymentMethod(transaction.paymentMethod);

      if (isCardPaymentMethod(paymentMethod) && transaction.paymentStatus !== "authorized") {
        return createErrorResponse(
          "PAYMENT_NOT_AUTHORIZED",
          "Card payment must be authorized before disbursement"
        );
      }
      if (isWalletPaymentMethod(paymentMethod) && transaction.paymentStatus !== "authorized") {
        return createErrorResponse(
          "PAYMENT_NOT_AUTHORIZED",
          "AirX wallet payment must be OTP-approved before disbursement"
        );
      }

      getStorage().transactions[txIndex].status = "completed";
      getStorage().transactions[txIndex].paymentStatus = "completed";
      await updateRemittanceTransactionStatus(transactionId, {
        status: "completed",
        statusCode: 300,
        receiptCode: getStorage().transactions[txIndex].referenceNumber,
        note: "Disbursement completed successfully",
        platform: "REMITTANCE_APP",
        metadata: {
          paymentMethod,
          referenceNumber: getStorage().transactions[txIndex].referenceNumber,
        },
      });
      saveStorage();
      return createResponse({
        status: "completed",
        paymentMethod,
        referenceNumber: getStorage().transactions[txIndex].referenceNumber,
      });
    },
  },

  // Notifications APIs
  notifications: {
    async list(
      params: { limit?: number; offset?: number; unread?: boolean } = {},
      token?: string
    ): Promise<{ items: NotificationItem[]; unreadCount: number; total: number }> {
      const qs = new URLSearchParams();
      if (params.limit !== undefined) qs.set("limit", String(params.limit));
      if (params.offset !== undefined) qs.set("offset", String(params.offset));
      if (params.unread !== undefined) qs.set("unread", String(params.unread));
      const query = qs.toString() ? `?${qs.toString()}` : "";
      const res = await requestBackend<{ items: NotificationItem[]; unreadCount: number; total: number }>(
        `/notifications${query}`,
        { headers: authHeaders(token) },
        token
      );
      if (res.success && res.data) return res.data;
      return { items: [], unreadCount: 0, total: 0 };
    },

    async markRead(id: string, token?: string): Promise<void> {
      await requestBackend(`/notifications/${id}/read`, {
        method: "PATCH",
        headers: authHeaders(token),
      }, token);
    },

    async markAllRead(token?: string): Promise<void> {
      await requestBackend("/notifications/read-all", {
        method: "PATCH",
        headers: authHeaders(token),
      }, token);
    },

    async remove(id: string, token?: string): Promise<void> {
      await requestBackend(`/notifications/${id}`, {
        method: "DELETE",
        headers: authHeaders(token),
      }, token);
    },
  },
};

export interface NotificationItem {
  id: string;
  userId: string;
  type: "transaction" | "kyc" | "security" | "system";
  channel: "in_app" | "email" | "sms" | "push";
  title: string;
  body: string;
  data?: Record<string, unknown>;
  read: boolean;
  readAt?: string;
  createdAt: string;
}
