import { ApiError, api } from "./client";
import type { User } from "@airx/shared/lib/api-types";
import type {
  ForgotPasswordRequest,
  ForgotPasswordResponse,
  VerifyResetOtpRequest,
  VerifyResetOtpResponse,
  ResetPasswordRequest,
  ResetPasswordResponse,
} from "../api-types";

export type SignupRequest = {
  fullName: string;
  phoneNumber: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type LoginRequest = {
  emailOrPhone: string;
  password: string;
};

export type VerifyOtpRequest = {
  emailOrPhone: string;
  otp: string;
};

export type ResendOtpRequest = {
  emailOrPhone: string;
};

export type AuthUser = User & {
  firstName?: string;
  middleName?: string;
  lastName?: string;
  phoneNumber?: string;
  [key: string]: unknown;
};

export type AuthPayload = {
  token: string;
  user: AuthUser;
  refreshToken?: string;
  expiresIn?: number;
};

export type SignupResponse = {
  message?: string;
  emailOrPhone?: string;
  user?: AuthUser;
  otp?: string;
};

export type ResendOtpResponse = {
  message?: string;
  otp?: string;
};

export type CheckAvailabilityRequest = {
  email?: string;
  phoneNumber?: string;
};

export type CheckAvailabilityResponse = {
  available: boolean;
  field: string;
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  statusCode?: number;
  message?: string;
  expires_in?: number;
  refresh_expires_in?: number;
};

function unwrapResponse<T>(payload: T | ApiEnvelope<T>): T {
  if (payload && typeof payload === "object" && "success" in payload) {
    const envelope = payload as ApiEnvelope<T>;
    if (envelope.success === false) {
      throw new ApiError(
        envelope.error?.message || envelope.message || "Request failed",
        envelope.statusCode ?? 400,
        envelope.error?.details ?? envelope
      );
    }

    return (envelope.data ?? payload) as T;
  }

  return payload as T;
}

export async function signup(data: SignupRequest): Promise<SignupResponse> {
  const parts = data.fullName.trim().split(/\s+/);
  const firstName = parts[0] ?? "";
  const lastName = parts.slice(1).join(" ");
  const payload = await api.post<SignupResponse | ApiEnvelope<SignupResponse>>(
    "/api/v1/onboarding/register",
    {
      email: data.email,
      password: data.password,
      first_name: firstName,
      last_name: lastName,
      phone_number: data.phoneNumber,
      customer_type: "individual",
    },
    { auth: false }
  );
  return unwrapResponse(payload);
}

type CustomerLoginResponse = {
  access_token: string;
  refresh_token?: string;
  customer_id: string;
  email: string;
  customer_type?: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string;
  business_name?: string | null;
  kyc_status?: string;
  kyc_level?: string;
  expires_in?: number;
};

function normalizeKycStatus(status?: string) {
  // Map raw BE values to the FE union in packages/.../api-types.ts:
  //   "not_submitted" | "pending" | "approved" | "rejected"
  //   | "info_requested" | "sent_back"
  // Anything we don't explicitly recognize defaults to "pending" so the
  // dashboard banner still fires the "under review" state rather than
  // silently letting a half-known status slip through.
  const normalized = String(status || "pending").toLowerCase();
  if (normalized === "approved" || normalized === "active") return "approved";
  if (normalized === "rejected") return "rejected";
  if (
    normalized === "not_submitted" ||
    normalized === "info_requested" ||
    normalized === "sent_back"
  ) {
    return normalized;
  }
  // pending | in_review | pending_review | pending_verification | anything else
  return "pending";
}

export async function login(data: LoginRequest): Promise<AuthPayload> {
  const raw = await api.post<ApiEnvelope<CustomerLoginResponse> | CustomerLoginResponse>(
    "/api/v1/auth/customer/login",
    { email: data.emailOrPhone, password: data.password },
    { auth: false }
  );

  const customer = unwrapResponse<CustomerLoginResponse>(raw);

  if (!customer.access_token || !customer.customer_id || !customer.email) {
    throw new ApiError(
      "Login failed. Please verify your account or try again.",
      400,
      raw
    );
  }

  return {
    token: customer.access_token,
    refreshToken: customer.refresh_token,
    expiresIn: customer.expires_in ?? raw?.expires_in,
    user: {
      id: customer.customer_id,
      email: customer.email,
      name: [customer.first_name, customer.last_name].filter(Boolean).join(" "),
      firstName: customer.first_name,
      lastName: customer.last_name,
      phone: customer.phone_number,
      phoneNumber: customer.phone_number,
      role: "customer",
      customerId: customer.customer_id,
      kycStatus: normalizeKycStatus(customer.kyc_status),
      refreshToken: customer.refresh_token,
    } as AuthUser,
  };
}

export async function refreshToken(token: string): Promise<AuthPayload> {
  const raw = await api.post<ApiEnvelope<CustomerLoginResponse>>(
    "/api/v1/auth/customer/refresh",
    { refresh_token: token },
    { auth: false }
  );

  const customer = raw?.data ?? (raw as unknown as CustomerLoginResponse);

  return {
    token: customer.access_token,
    refreshToken: customer.refresh_token,
    expiresIn: customer.expires_in ?? raw?.expires_in,
    user: {
      id: customer.customer_id,
      email: customer.email,
      name: [customer.first_name, customer.last_name].filter(Boolean).join(" "),
      firstName: customer.first_name,
      lastName: customer.last_name,
      role: "customer",
      customerId: customer.customer_id,
      kycStatus: normalizeKycStatus(customer.kyc_status),
      refreshToken: customer.refresh_token,
    } as AuthUser,
  };
}

export async function verifyOtp(data: VerifyOtpRequest): Promise<AuthPayload> {
  const payload = await api.post<AuthPayload | ApiEnvelope<AuthPayload>>(
    "/api/v1/onboarding/verify-email",
    { email: data.emailOrPhone, otp: data.otp },
    { auth: false }
  );
  return unwrapResponse(payload);
}

export async function resendOtp(data: ResendOtpRequest): Promise<ResendOtpResponse> {
  const payload = await api.post<ResendOtpResponse | ApiEnvelope<ResendOtpResponse>>(
    "/api/v1/onboarding/resend-otp",
    { email: data.emailOrPhone },
    { auth: false }
  );
  return unwrapResponse(payload);
}

export async function checkAvailability(
  data: CheckAvailabilityRequest
): Promise<CheckAvailabilityResponse | null> {
  try {
    const payload = await api.post<
      CheckAvailabilityResponse | ApiEnvelope<CheckAvailabilityResponse>
    >("/api/v1/auth/customer/check-availability", data, { auth: false });
    return unwrapResponse(payload);
  } catch (error) {
    if (error instanceof ApiError && error.status === 0) {
      return null;
    }

    throw error;
  }
}

export async function forgotPassword(
  data: ForgotPasswordRequest
): Promise<ForgotPasswordResponse> {
  const payload = await api.post<
    ForgotPasswordResponse | ApiEnvelope<ForgotPasswordResponse>
  >("/api/v1/auth/customer/forgot-password", { email: data.emailOrPhone }, { auth: false });
  const result = unwrapResponse(payload);
  const raw = payload as any;
  const generatedOtp = raw?.generatedOtp ?? raw?.data?.generatedOtp ?? raw?.devOtp ?? raw?.data?.devOtp;
  const devOtpSentTo = raw?.devOtpSentTo ?? raw?.data?.devOtpSentTo;
  return {
    ...result,
    devOtp: generatedOtp ?? result.devOtp ?? undefined,
    devOtpSentTo: devOtpSentTo ?? result.devOtpSentTo ?? undefined,
  };
}

export async function verifyResetOtp(
  data: VerifyResetOtpRequest
): Promise<VerifyResetOtpResponse> {
  // The backend combines OTP verification with the final reset step.
  // Return the OTP itself as resetSessionToken — it will be passed as
  // reset_token when the user submits their new password.
  return { success: true, message: "OTP accepted", resetSessionToken: data.otp };
}

export async function resetPassword(
  data: ResetPasswordRequest
): Promise<ResetPasswordResponse> {
  try {
    const payload = await api.post<
      ResetPasswordResponse | ApiEnvelope<ResetPasswordResponse>
    >("/api/v1/auth/customer/reset-password", {
      email: data.emailOrPhone,
      reset_token: data.resetSessionToken,
      new_password: data.newPassword,
      confirm_password: data.confirmPassword,
    }, { auth: false });

    return unwrapResponse(payload);
  } catch (error) {
    if (error instanceof ApiError && error.details && typeof error.details === "object") {
      const details = error.details as {
        error?: { code?: string; message?: string };
        code?: string;
        message?: string;
      };

      const errorCode = details.error?.code ?? details.code;

      if (errorCode === "INVALID_OR_EXPIRED_TOKEN") {
        throw new ApiError(
          "This reset link is invalid or has expired. Please request a new one.",
          error.status,
          error.details
        );
      }

      if (errorCode === "PASSWORDS_DO_NOT_MATCH") {
        throw new ApiError(
          details.error?.message || details.message || "Passwords do not match.",
          error.status,
          {
            ...details,
            field: "confirmPassword",
          }
        );
      }
    }

    throw error;
  }
}

export async function verifyEmail(token: string): Promise<void> {
  await api.post(`/api/v1/customers/verify-email/${token}`, {}, { auth: false });
}
