import { resolveGatewayApiBaseUrl } from "./api-base";

export type RemittanceTransactionStatus =
  | "INITIATED"
  | "VALIDATED"
  | "RISK_EVALUATED"
  | "STEP_UP_REQUIRED"
  | "AUTHORIZED"
  | "EXECUTING"
  | "EXECUTED"
  | "FAILED"
  | "BLOCKED"
  | "PENDING_REVIEW"
  | "CANCELLED"
  | "PENDING_RECOVERY"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export interface RemittanceTransaction {
  id: string;
  recipient: string;
  bank: string;
  amount: number;
  currency: string;
  status: RemittanceTransactionStatus;
  date: string;
  /** Full ISO timestamp the transfer was created */
  createdAt: string;
  etbAmount: number;
  /** Transfer reference (TXN-…) */
  referenceNumber: string;
  /** MPGS order id of the latest card payment attempt (9 digits), if any */
  orderId: string;
  /** MPGS order status of that payment, upper-cased (e.g. "CAPTURED"); "" before any payment */
  paymentStatus: string;
  fee: number;
  exchangeRate: number;
  paymentMethod: string;
  /** Send via Agent: the code to pay with at an agent (until paid, cancelled or expired) */
  agentCode?: string;
}

// transaction-service status → customer-facing status
const STATUS_MAP: Record<string, RemittanceTransactionStatus> = {
  PENDING: "INITIATED",
  PROCESSING: "EXECUTING",
  COMPLETED: "EXECUTED",
  FAILED: "FAILED",
  REFUNDED: "REFUNDED",
  PARTIALLY_REFUNDED: "PARTIALLY_REFUNDED",
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  mastercard: "Mastercard",
  visa: "Visa",
  ach: "US Bank (ACH)",
  wallet_balance: "AirX Wallet",
  airx_wallet: "AirX Wallet",
  airxwallet: "AirX Wallet",
  agent_cash: "Cash at an agent",
};

/**
 * The signed-in customer's remittances, newest first, from
 * GET /transactions/remittance/mine. Throws if the request fails.
 */
export async function fetchMyTransactions(): Promise<RemittanceTransaction[]> {
  const token = localStorage.getItem("auth_token");
  if (!token) return [];

  const res = await fetch(`${resolveGatewayApiBaseUrl()}/transactions/remittance/mine`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Failed to load transactions (${res.status})`);

  const json = await res.json();
  const rows: any[] = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];

  return rows.map((r) => {
    const amount = Number(r.amount) || 0;
    const exchangeRate = Number(r.exchange_rate) || 0;
    const method = String(r.payment_method || "").toLowerCase();
    return {
      id: String(r.id),
      recipient: r.recipient || "Recipient",
      bank: r.bank || "—",
      amount,
      currency: r.currency || "USD",
      status: STATUS_MAP[String(r.status).toUpperCase()] || "INITIATED",
      date: String(r.created_at || "").slice(0, 10),
      createdAt: String(r.created_at || ""),
      etbAmount: r.target_amount != null ? Number(r.target_amount) : amount * exchangeRate,
      referenceNumber: r.reference || "",
      orderId: r.order_id ? String(r.order_id) : "",
      paymentStatus: r.payment_status ? String(r.payment_status).toUpperCase() : "",
      fee: Number(r.fee) || 0,
      exchangeRate,
      paymentMethod: PAYMENT_METHOD_LABELS[method] || r.payment_method || "Card",
      agentCode: r.agent_code ? String(r.agent_code) : "",
    };
  });
}

export type TransactionStatusFilter = "ALL" | "EXECUTED" | "EXECUTING" | "FAILED";

export const isInProgressTransaction = (tx: RemittanceTransaction) =>
  tx.status === "EXECUTING" || tx.status === "INITIATED";

export const isFailedTransaction = (tx: RemittanceTransaction) =>
  tx.status === "FAILED" || tx.status === "CANCELLED" || tx.status === "BLOCKED";

/**
 * The customer's transfers matching a search (recipient, bank, TXN reference or MPGS order id)
 * and a status filter. Keeps the input order (newest first) and returns all matches.
 */
export function filterTransactions(
  transactions: RemittanceTransaction[],
  query: string,
  status: TransactionStatusFilter
): RemittanceTransaction[] {
  const q = query.trim().toLowerCase();
  return transactions.filter((tx) => {
    const matchesSearch =
      !q ||
      tx.recipient.toLowerCase().includes(q) ||
      tx.bank.toLowerCase().includes(q) ||
      tx.referenceNumber.toLowerCase().includes(q) ||
      tx.orderId.includes(q);
    const matchesStatus =
      status === "ALL"
        ? true
        : status === "EXECUTED"
        ? tx.status === "EXECUTED"
        : status === "FAILED"
        ? isFailedTransaction(tx)
        : isInProgressTransaction(tx);
    return matchesSearch && matchesStatus;
  });
}

// ── Customer-facing status (dashboard) ───────────────────────────────────────

/** The statuses a customer sees. */
export type CustomerTransactionStatus =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED"
  | "DISPUTED";

export const CUSTOMER_STATUS_LABELS: Record<CustomerTransactionStatus, string> = {
  PENDING: "Pending",
  COMPLETED: "Completed",
  FAILED: "Failed",
  REFUNDED: "Refunded",
  PARTIALLY_REFUNDED: "Partially refunded",
  DISPUTED: "Under dispute",
};

/**
 * A completed transfer: paid out (EXECUTED), or its card payment was captured by MPGS
 * (payment status CAPTURED), unless it has since failed or been refunded.
 */
export function isCompletedTransaction(tx: RemittanceTransaction): boolean {
  if (isFailedTransaction(tx) || tx.status === "REFUNDED" || tx.status === "PARTIALLY_REFUNDED") return false;
  return tx.status === "EXECUTED" || tx.paymentStatus === "CAPTURED";
}

/**
 * Pending, Completed, Failed, Refunded, Partially refunded or Under dispute. An open error
 * report on the transfer (Reg E dispute) takes precedence over its processing status;
 * a captured card payment counts as Completed.
 */
export function getCustomerStatus(
  tx: RemittanceTransaction,
  disputedRefs: ReadonlySet<string> = new Set()
): CustomerTransactionStatus {
  if (isDisputed(tx, disputedRefs)) return "DISPUTED";
  if (tx.status === "REFUNDED") return "REFUNDED";
  if (tx.status === "PARTIALLY_REFUNDED") return "PARTIALLY_REFUNDED";
  if (isFailedTransaction(tx)) return "FAILED";
  if (isCompletedTransaction(tx)) return "COMPLETED";
  return "PENDING";
}

function isDisputed(tx: RemittanceTransaction, disputedRefs: ReadonlySet<string>): boolean {
  if (disputedRefs.size === 0) return false;
  return [tx.referenceNumber, tx.id, tx.orderId].some((ref) => !!ref && disputedRefs.has(ref.toUpperCase()));
}

// Error-report statuses that mean the dispute is still open
const OPEN_DISPUTE_STATUSES = new Set(["pending", "under_investigation"]);

/**
 * Transfer references (upper-cased) with an open dispute, from the customer's
 * error reports (GET /compliance/error-resolution/my). Empty set if the request fails,
 * so the dashboard still loads.
 */
export async function fetchMyDisputedRefs(): Promise<Set<string>> {
  const token = localStorage.getItem("auth_token");
  if (!token) return new Set();
  try {
    const res = await fetch(`${resolveGatewayApiBaseUrl()}/compliance/error-resolution/my`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return new Set();
    const json = await res.json();
    const rows: any[] = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
    return new Set(
      rows
        .filter((r) => r?.transaction_ref && OPEN_DISPUTE_STATUSES.has(String(r.status).toLowerCase()))
        .map((r) => String(r.transaction_ref).trim().toUpperCase())
    );
  } catch {
    return new Set();
  }
}

export interface CustomerTransactionFilters {
  /** Recipient, bank, TXN reference or MPGS order id */
  query: string;
  status: CustomerTransactionStatus | "ALL";
  /** Exact bank name as shown on the transfer, or "ALL" */
  bank: string;
  /** Inclusive YYYY-MM-DD bounds in the customer's local time zone; empty = open */
  from: string;
  to: string;
}

export const EMPTY_TRANSACTION_FILTERS: CustomerTransactionFilters = {
  query: "",
  status: "ALL",
  bank: "ALL",
  from: "",
  to: "",
};

/**
 * The day the transfer was created, as YYYY-MM-DD in the customer's local time zone
 * (a transfer sent at 9 PM in New York is that day, not the next UTC day).
 * Falls back to the UTC date when the timestamp is missing or invalid.
 */
export function localDateKey(tx: RemittanceTransaction): string {
  const d = new Date(tx.createdAt);
  if (!tx.createdAt || isNaN(d.getTime())) return tx.date;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Transfers matching every filter, in the given order (newest first). */
export function filterCustomerTransactions(
  transactions: RemittanceTransaction[],
  filters: CustomerTransactionFilters,
  disputedRefs: ReadonlySet<string> = new Set()
): RemittanceTransaction[] {
  const byQuery = filterTransactions(transactions, filters.query, "ALL");
  return byQuery.filter((tx) => {
    if (filters.status !== "ALL" && getCustomerStatus(tx, disputedRefs) !== filters.status) return false;
    if (filters.bank !== "ALL" && tx.bank !== filters.bank) return false;
    if (filters.from || filters.to) {
      const day = localDateKey(tx);
      if (filters.from && day < filters.from) return false;
      if (filters.to && day > filters.to) return false;
    }
    return true;
  });
}
