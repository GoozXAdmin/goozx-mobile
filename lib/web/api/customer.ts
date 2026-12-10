import { api } from "./client";
import type { User } from "@airx/shared/lib/api-types";
import type { KycReviewStatusData } from "../api-types";

export type UpdateProfileRequest = {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  dateOfBirth?: string;
};

export type ChangePasswordRequest = {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
};

export type KycStatusResponse = {
  status: string;
  kycStatus: string;
  kycLevel: string;
  onboardingStep: number;
};

/**
 * Backend customer profile responses use snake_case fields and are sometimes
 * wrapped in a `{ success, data }` gateway envelope. The frontend `User` model
 * is camelCase, so map the raw payload into it. Without this, profile fields
 * (notably phone number, names, and date of birth) never populate on the
 * settings page even though the backend returned them.
 *
 * Note: `lastName` is mapped straight from the backend — we never copy
 * `firstName` into it, so single-name accounts do not get a duplicated surname.
 */
function normalizeCustomerProfile(payload: unknown): User {
  const source =
    payload && typeof payload === "object" && "success" in payload && "data" in payload
      ? (payload as { data: unknown }).data
      : payload;
  const d = (source && typeof source === "object" ? source : {}) as Record<string, any>;

  const firstName = d.first_name ?? d.firstName ?? "";
  const lastName = d.last_name ?? d.lastName ?? "";
  const name =
    [firstName, lastName].filter(Boolean).join(" ").trim() ||
    d.name ||
    d.full_name ||
    "";

  return {
    id: d.id ?? d.customer_id ?? "",
    email: d.email ?? "",
    name,
    phone: d.phone_number ?? d.phone ?? d.phoneNumber ?? "",
    customerType: d.customer_type ?? d.customerType,
    firstName: firstName || undefined,
    lastName: lastName || undefined,
    businessName: d.business_name ?? d.businessName,
    country: d.country ?? undefined,
    nationality: d.nationality ?? undefined,
    dateOfBirth: d.date_of_birth ?? d.dateOfBirth ?? d.dob ?? undefined,
    kycStatus: (d.kyc_status ?? d.kycStatus ?? "pending") as User["kycStatus"],
    kycLevel: d.kyc_level ?? d.kycLevel ?? undefined,
    avatar: d.avatar ?? undefined,
  } as User;
}

export async function getProfile(): Promise<User> {
  // We'll try both endpoints as a fallback mechanism
  try {
    return normalizeCustomerProfile(await api.get<unknown>("/api/v1/customers/profile"));
  } catch {
    return normalizeCustomerProfile(await api.get<unknown>("/api/v1/auth/customer/profile"));
  }
}

export async function updateProfile(data: UpdateProfileRequest): Promise<User> {
  // Backend expects snake_case (mirrors the onboarding/register contract).
  const body: Record<string, unknown> = {};
  if (data.firstName !== undefined) body.first_name = data.firstName;
  if (data.lastName !== undefined) body.last_name = data.lastName;
  if (data.phoneNumber !== undefined) body.phone_number = data.phoneNumber;
  if (data.dateOfBirth !== undefined) body.date_of_birth = data.dateOfBirth;

  return normalizeCustomerProfile(await api.patch<unknown>("/api/v1/customers/profile", body));
}

export async function getKycStatus(): Promise<KycStatusResponse> {
  return await api.get<KycStatusResponse>("/api/v1/customers/status");
}

/**
 * Fetch the authenticated customer's most recent admin compliance review
 * state. Used by the customer-facing kyc-status page to show
 * rejection_reason / requested_documents / last_action.
 *
 * Returns null if the call fails or returns no data — callers should
 * degrade gracefully and show a status-only view.
 */
export async function getKycReviewStatus(): Promise<KycReviewStatusData | null> {
  try {
    const payload = await api.get<
      KycReviewStatusData | { success: boolean; data: KycReviewStatusData }
    >("/api/v1/customers/kyc-review-status");
    // Some backends wrap the data, others return it flat. Handle both.
    if (
      payload &&
      typeof payload === "object" &&
      "success" in payload &&
      (payload as { success: boolean }).success === true &&
      "data" in payload
    ) {
      return (payload as { data: KycReviewStatusData }).data ?? null;
    }
    return payload as KycReviewStatusData;
  } catch {
    return null;
  }
}

export async function changePassword(data: ChangePasswordRequest): Promise<{ message: string }> {
  return await api.post<{ message: string }>("/api/v1/auth/customer/change-password", {
    current_password: data.currentPassword,
    new_password: data.newPassword,
    confirm_password: data.confirmPassword,
  });
}

export async function getActiveSessions(): Promise<any[]> {
  return await api.get<any[]>("/api/v1/customers/sessions");
}

export async function revokeSession(sessionId: string): Promise<{ success: boolean }> {
  return await api.delete<{ success: boolean }>(`/api/v1/customers/sessions/${sessionId}`);
}

export async function revokeAllOtherSessions(): Promise<{ success: boolean }> {
  return await api.delete<{ success: boolean }>("/api/v1/customers/sessions");
}

export async function deleteAccount(password: string): Promise<{ success: boolean }> {
  return await api.post<{ success: boolean }>("/api/v1/auth/customer/account/delete", { password });
}

export type DisputeRequest = {
  transactionId: string;
  reason: string;
  description: string;
};

export async function submitDispute(data: DisputeRequest): Promise<{ message: string; caseId?: string }> {
  return await api.post<{ message: string; caseId?: string }>("/api/v1/transactions/dispute", data);
}

export async function cancelTransaction(transactionId: string, reason: string): Promise<{ message: string }> {
  return await api.post<{ message: string }>(`/api/v1/transactions/${transactionId}/cancel`, { reason });
}

export type RateAlertRequest = {
  targetRate: number;
  currency: string;
  direction: "above" | "below";
};

export async function getRateAlerts(): Promise<any[]> {
  return await api.get<any[]>("/api/v1/customers/rate-alerts");
}

export async function createRateAlert(data: RateAlertRequest): Promise<{ id: string; message: string }> {
  return await api.post<{ id: string; message: string }>("/api/v1/customers/rate-alerts", data);
}

export async function deleteRateAlert(alertId: string): Promise<{ success: boolean }> {
  return await api.delete<{ success: boolean }>(`/api/v1/customers/rate-alerts/${alertId}`);
}

export async function getNotifications(): Promise<any[]> {
  return await api.get<any[]>("/api/v1/customers/notifications");
}

export async function markNotificationRead(notificationId: string): Promise<{ success: boolean }> {
  return await api.patch<{ success: boolean }>(`/api/v1/customers/notifications/${notificationId}/read`, {});
}

export async function markAllNotificationsRead(): Promise<{ success: boolean }> {
  return await api.post<{ success: boolean }>("/api/v1/customers/notifications/read-all", {});
}
