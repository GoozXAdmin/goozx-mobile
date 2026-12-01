/**
 * KYC gate, same rule as the website (src/app/send/layout.tsx and dashboard/page.tsx):
 * sending is allowed only when the customer's KYC is approved or the account is active.
 * When the saved status isn't approved, ask the server for the live one before deciding.
 */
import type { User } from "@airx/shared/lib/api-types";

export function isApprovedStatus(status?: string) {
  const s = (status ?? "").toLowerCase();
  return s === "approved" || s === "active";
}

/** The server may also report "active" for accounts approved before KYC statuses existed. */
type AccountUser = User & { status?: string };

export function isCachedApproved(user: AccountUser | null | undefined) {
  return isApprovedStatus(user?.kycStatus) || (user?.status ?? "").toLowerCase() === "active";
}

/** Returns a copy of the user with the latest KYC status from the server. */
export function withKycStatus(user: User, status: string): User {
  return { ...user, kycStatus: status as User["kycStatus"] };
}

/** Same request the website's send layout makes. Returns the live status, or null if it couldn't be read. */
export async function fetchLiveKyc(token?: string): Promise<{ approved: boolean; kycStatus: string } | null> {
  if (!token) return null;
  try {
    const r = await fetch("/api/v1/customers/profile", { headers: { Authorization: `Bearer ${token}` } });
    const data = await r.json();
    const profile = data?.data ?? data;
    const kycStatus: string = profile?.kycStatus ?? profile?.kyc_status ?? "";
    const accountStatus: string = profile?.status ?? "";
    if (!kycStatus && !accountStatus) return null;
    return { approved: isApprovedStatus(kycStatus) || accountStatus.toLowerCase() === "active", kycStatus: kycStatus.toLowerCase() };
  } catch {
    return null;
  }
}
