// Fallback hardcoded limit used only when the server is unreachable
export const DAILY_LIMIT_USD = 10_000;
export const DAILY_TX_LOG_KEY = "daily_tx_log";

type DailyTxEntry = { amount: number; ts: number };

// ── Offline localStorage fallback ────────────────────────────────────────────

export function getDailySpent(): number {
  try {
    const raw = localStorage.getItem(DAILY_TX_LOG_KEY);
    if (!raw) return 0;
    const log: DailyTxEntry[] = JSON.parse(raw);
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    return log.filter((e) => e.ts >= cutoff).reduce((sum, e) => sum + e.amount, 0);
  } catch {
    return 0;
  }
}

export function recordDailyTx(amount: number) {
  try {
    const raw = localStorage.getItem(DAILY_TX_LOG_KEY);
    const log: DailyTxEntry[] = raw ? JSON.parse(raw) : [];
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const pruned = log.filter((e) => e.ts >= cutoff);
    pruned.push({ amount, ts: Date.now() });
    localStorage.setItem(DAILY_TX_LOG_KEY, JSON.stringify(pruned));
  } catch {
    // localStorage unavailable — no-op
  }
}

// ── Server-side limit API ─────────────────────────────────────────────────────

export interface PeriodUsage {
  limit: number;
  used: number;
  remaining: number;
}

/** How the customer can reach the next level (null when they're at the top). */
export interface NextLevelHint {
  level: "basic" | "full" | "premium";
  /** Things they can do themselves. Empty when it's the compliance team's call. */
  steps: string[];
  how: string;
}

export interface ServerLimits {
  kyc_level: string;
  daily: PeriodUsage;
  weekly: PeriodUsage;
  monthly: PeriodUsage;
  is_active: boolean;
  next_level?: NextLevelHint | null;
}

/** A level switched off, or any limit of $0, means this customer can't send. */
export function sendingBlocked(l: ServerLimits) {
  return !l.is_active || l.daily.limit <= 0 || l.weekly.limit <= 0 || l.monthly.limit <= 0;
}

export interface ValidateResult {
  allowed: boolean;
  violations: string[];
  limits: ServerLimits;
}

export async function fetchLimitsFromServer(token: string): Promise<ServerLimits | null> {
  try {
    const res = await fetch("/api/v1/customers/limits", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return (json?.data ?? json) as ServerLimits;
  } catch {
    return null;
  }
}

export async function validateWithServer(
  amountUsd: number,
  token: string,
): Promise<ValidateResult | null> {
  try {
    const res = await fetch("/api/v1/customers/transactions/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ amount_usd: amountUsd }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return (json?.data ?? json) as ValidateResult;
  } catch {
    return null;
  }
}

export async function recordWithServer(
  amountUsd: number,
  transactionRef: string | undefined,
  token: string,
  travelRule?: {
    sender_address?: string;
    recipient_name?: string;
    recipient_address?: string;
    recipient_account?: string;
    destination_country?: string;
  },
): Promise<boolean> {
  try {
    const res = await fetch("/api/v1/customers/transactions/record", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        amount_usd: amountUsd,
        transaction_ref: transactionRef,
        ...travelRule,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
