// lib/api/bill-payment-api.ts
//
// Routes ALL requests through the Gateway (NEXT_PUBLIC_API_URL / fallback: /api/v1).
// Never bypass directly to the transaction microservice — the Gateway enforces
// JWT authentication and X-Platform-Code validation on every bill-payment call.

const PLATFORM_CODE = process.env.NEXT_PUBLIC_PLATFORM_CODE || "remittance_app";

/**
 * Resolve the API base URL.
 *
 * Priority:
 *   1. NEXT_PUBLIC_API_URL  (set in .env.local — points to Gateway, e.g. http://localhost:8001/api/v1)
 *   2. In-browser relative fallback: /api/v1  (works when Next.js proxy rewrites /api → Gateway)
 *
 * We intentionally do NOT hardcode a bypass to :3003.  The Gateway owns
 * authentication, rate-limiting, and circuit-breaking for every request.
 */
function resolveApiBase(): string {
  const envUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
  if (envUrl) return envUrl;
  return "/api/v1";
}

const API_BASE_URL = resolveApiBase();

// ---------------------------------------------------------------------------
// Types — kept in sync with backend DTOs and entity fields
// ---------------------------------------------------------------------------

export interface BillService {
  id: string;
  /** Short machine-readable code, e.g. "ELECTRIC_BILL", "AIRTIME" */
  code: string;
  /** Human-readable name returned by the backend */
  name: string;
  /** Service category, e.g. "utility", "telecom", "government" */
  category: string;
  /** Provider code used internally by the backend */
  providerCode: string;
  /** Regex pattern the reference value must satisfy */
  referencePattern: string;
  minAmountUSD: number;
  maxAmountUSD: number;
  /** List of bank_codes this service supports; empty array = all banks allowed */
  supportedBankCodes: string[];
  isActive: boolean;
}

export interface FxBankOption {
  /** Equals bank_code from FxRate entity (e.g. "AWASH", "CBE") */
  id: string;
  code: string;
  name: string;
  rate: number;
  currency: string;
}

export interface InitDataResponse {
  services: BillService[];
  banks: FxBankOption[];
}

/**
 * POST /bill-payment/checkout/verify
 * Matches backend VerifyCheckoutDto exactly.
 */
export interface VerifyBillDto {
  serviceId: string;
  /** bank_code from FxBankOption (e.g. "AWASH") */
  bankId: string;
  reference: string;
  /** Optional override; backend validates against service min/max */
  amountUSD?: number;
}

/**
 * Response from POST /bill-payment/checkout/verify
 */
export interface VerificationResponse {
  verificationId: string;
  expiresAt: string;
  service: {
    id: string;
    code: string;
    name: string;
  };
  bank: {
    id: string;
    code: string;
    name: string;
    rate: number;
    currency: string;
  };
  reference: string;
  customerName: string;
  amounts: {
    amountUSD: number;
    feeUSD: number;
    totalUSD: number;
    exchangeRate: number;
    amountLocal: number;
    localCurrency: string;
  };
}

/**
 * POST /bill-payment/checkout/confirm
 * Matches backend ConfirmCheckoutDto exactly.
 */
export interface ConfirmPaymentDto {
  verificationId: string;
  /** Exactly 6 digits */
  otp: string;
}

export interface ConfirmPaymentResponse {
  receiptNumber: string;
  transactionId: string;
  status: string;
  paidAt: string;
  service: string;
  bank: string;
  reference: string;
  amountUSD: number;
  feeUSD: number;
  totalUSD: number;
}

/**
 * POST /bill-payment/checkout/resend-otp
 * Matches backend ResendOtpDto exactly.
 */
export interface ResendOtpDto {
  verificationId: string;
}

export interface BillTransaction {
  id: string;
  receiptNumber: string;
  reference: string;
  status: string;
  amountUSD: number;
  feeUSD: number;
  totalUSD: number;
  amountLocal: number;
  localCurrency: string;
  service: {
    id: string;
    code: string;
    name: string;
  } | null;
  bank: string;
  created_at: string;
}

export interface TransactionsResponse {
  data: BillTransaction[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ---------------------------------------------------------------------------
// API Client
// ---------------------------------------------------------------------------

class BillPaymentApi {
  private getAuthToken(): string | null {
    // Matches AUTH_TOKEN_STORAGE_KEY used in auth-context.tsx
    if (typeof window === "undefined") return null;
    return localStorage.getItem("auth_token");
  }

  private buildHeaders(extra: Record<string, string> = {}): Record<string, string> {
    const token = this.getAuthToken();
    return {
      "Content-Type": "application/json",
      "X-Platform-Code": PLATFORM_CODE,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extra,
    };
  }

  /**
   * Generic fetch wrapper.
   *
   * Handles both the legacy bare response shape (what the transaction service
   * returns directly) and the Gateway-wrapped envelope { success, data }.
   * Throws a descriptive Error on HTTP error so callers can display
   * err.message in the UI.
   */
  private async request<T>(
    method: "GET" | "POST",
    endpoint: string,
    body?: unknown
  ): Promise<T> {
    const url = `${API_BASE_URL}/bill-payment/checkout${endpoint}`;
    const init: RequestInit = {
      method,
      headers: this.buildHeaders(),
      credentials: "include",
    };

    if (body !== undefined && method !== "GET") {
      init.body = JSON.stringify(body);
    }

    const response = await fetch(url, init);

    if (!response.ok) {
      let message = `Request failed: ${response.status} ${response.statusText}`;
      try {
        const errBody = await response.json();
        // NestJS validation error arrays
        if (Array.isArray(errBody?.message)) {
          message = errBody.message.join(", ");
        } else if (typeof errBody?.message === "string") {
          message = errBody.message;
        } else if (typeof errBody?.error?.message === "string") {
          message = errBody.error.message;
        } else if (typeof errBody?.error === "string") {
          message = errBody.error;
        }
      } catch {
        // body was not JSON — keep the default message
      }
      throw new Error(message);
    }

    const resBody: unknown = await response.json();

    // Gateway envelope: { success: boolean, data: T }
    if (
      resBody !== null &&
      typeof resBody === "object" &&
      "success" in resBody &&
      "data" in resBody
    ) {
      return (resBody as { success: boolean; data: T }).data;
    }

    return resBody as T;
  }

  /** GET /bill-payment/checkout/init — no auth required */
  async getInitData(): Promise<InitDataResponse> {
    return this.request<InitDataResponse>("GET", "/init");
  }

  /** POST /bill-payment/checkout/verify — JWT required */
  async verifyBill(dto: VerifyBillDto): Promise<VerificationResponse> {
    return this.request<VerificationResponse>("POST", "/verify", dto);
  }

  /** POST /bill-payment/checkout/confirm — JWT required */
  async confirmPayment(dto: ConfirmPaymentDto): Promise<ConfirmPaymentResponse> {
    return this.request<ConfirmPaymentResponse>("POST", "/confirm", dto);
  }

  /** POST /bill-payment/checkout/resend-otp — JWT required */
  async resendOtp(dto: ResendOtpDto): Promise<{ message: string }> {
    return this.request<{ message: string }>("POST", "/resend-otp", dto);
  }

  /** GET /bill-payment/checkout/transactions — JWT required */
  async getTransactions(
    page = 1,
    limit = 20,
    serviceId?: string
  ): Promise<TransactionsResponse> {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (serviceId) params.append("serviceId", serviceId);

    const url = `${API_BASE_URL}/bill-payment/checkout/transactions?${params.toString()}`;
    const response = await fetch(url, {
      method: "GET",
      headers: this.buildHeaders(),
      credentials: "include",
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch transactions: ${response.status} ${response.statusText}`);
    }

    const resBody: unknown = await response.json();
    // Handle gateway envelope
    if (
      resBody !== null &&
      typeof resBody === "object" &&
      "success" in resBody &&
      "data" in resBody
    ) {
      return (resBody as { success: boolean; data: TransactionsResponse }).data;
    }
    return resBody as TransactionsResponse;
  }
}

export const billPaymentApi = new BillPaymentApi();