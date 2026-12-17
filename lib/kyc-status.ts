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

/* ── Funding intent (KYC applies to cash senders only) ───────────────────── */

/**
 * airX only does its own KYC for cash-funded sends — card and ACH are already
 * KYC'd by the issuer, so those senders prove possession with a transaction OTP
 * instead. The intent is asked at signup and persisted on the device; anyone who
 * registered before the question existed has no stored intent and is treated as
 * a card/bank sender (no KYC gate).
 */
export type FundingIntent = "debit_card" | "credit_card" | "ach" | "cash";

const FUNDING_INTENT_KEY = "airx_funding_intent";

export function getFundingIntent(): FundingIntent | null {
  const v = localStorage.getItem(FUNDING_INTENT_KEY);
  return v === "debit_card" || v === "credit_card" || v === "ach" || v === "cash" ? v : null;
}

export function setFundingIntent(intent: FundingIntent) {
  localStorage.setItem(FUNDING_INTENT_KEY, intent);
}

/** Cash-funded sends are the only ones that need airX KYC. */
export function intentNeedsKyc(intent: FundingIntent | null) {
  return intent === "cash";
}

/** True when this device declared cash and the customer isn't KYC-approved yet. */
export function kycGateBlocksSend(user: AccountUser | null | undefined) {
  return intentNeedsKyc(getFundingIntent()) && !isCachedApproved(user);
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
