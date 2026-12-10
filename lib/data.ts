/** Read-only data for home, activity and rates, from the same sources the website uses. */
import { useCallback, useEffect, useState } from "react";
import { currentExchangeRate, fetchAllExchangeRates, getBankExchangeRates, lastCBEResponse } from "./web/exchange-rates";
import { fetchMyTransactions, type RemittanceTransaction } from "./web/transactions";
import { DEMO_MODE } from "./platform/demo-mode";
import type { Receipt } from "./send-flow";
import { bankCodeFromName } from "./banks";

/* ── Transactions ───────────────────────────────────────────────────────── */

export type Tx = {
  id: string;
  recipient: string;
  bank: string;
  bankCode?: string;
  amount: number;
  etbAmount: number;
  fee: number;
  exchangeRate: number;
  status: string;
  date: string;
  referenceNumber: string;
  paymentMethod: string;
};

/** Status shown to people: transfers land within about a minute, so anything moving is shown as sent. */
export function statusInfo(status: string): {
  key: "appStatusDelivered" | "appStatusSent" | "appStatusFailed" | "appStatusRefunded" | "appStatusReview";
  tone: "pink" | "purple" | "danger" | "neutral";
} {
  const s = status.toUpperCase();
  if (s === "EXECUTED" || s === "COMPLETED") return { key: "appStatusDelivered", tone: "pink" };
  if (["FAILED", "BLOCKED", "CANCELLED"].includes(s)) return { key: "appStatusFailed", tone: "danger" };
  if (["REFUNDED", "PARTIALLY_REFUNDED"].includes(s)) return { key: "appStatusRefunded", tone: "neutral" };
  if (["PENDING_REVIEW", "STEP_UP_REQUIRED", "PENDING_RECOVERY"].includes(s)) return { key: "appStatusReview", tone: "neutral" };
  return { key: "appStatusSent", tone: "purple" };
}

function localReceipts(): Tx[] {
  const out: Tx[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith("remittance_receipt_")) continue;
      const r = JSON.parse(localStorage.getItem(k) || "null") as Receipt | null;
      if (!r || !r.txnId) continue;
      out.push({
        id: r.txnId,
        recipient: r.recipientName,
        bank: r.bankName,
        bankCode: r.bankCode,
        amount: r.amount,
        etbAmount: r.etbAmount,
        fee: r.fee,
        exchangeRate: r.exchangeRate,
        status: "EXECUTED",
        date: r.date,
        referenceNumber: r.receiptCode,
        paymentMethod: r.paymentMethod,
      });
    }
  } catch {}
  return out;
}

// The account's last history from the server. The "remittance_" prefix means it is removed when a
// different account signs in (see lib/auth-context.tsx).
const HISTORY_KEY = "remittance_history";

function fromServer(r: RemittanceTransaction): Tx {
  return {
    // The reference is the transfer id used during sending, so it matches this phone's receipts.
    id: r.referenceNumber || r.id,
    recipient: r.recipient,
    bank: r.bank,
    bankCode: bankCodeFromName(r.bank),
    amount: r.amount,
    etbAmount: r.etbAmount,
    fee: r.fee,
    exchangeRate: r.exchangeRate,
    status: r.status,
    date: r.createdAt || r.date,
    referenceNumber: r.referenceNumber,
    paymentMethod: r.paymentMethod,
  };
}

function savedHistory(): Tx[] {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/**
 * The account's transfers, newest first: the last history from the server plus any transfer sent
 * from this phone that the server doesn't list yet. Available at once, without a network call.
 */
export function getTransactions(): Tx[] {
  const server = savedHistory();
  const known = new Set(server.map((tx) => tx.id));
  const pending = localReceipts().filter((tx) => !known.has(tx.id));
  return [...server, ...pending].sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Loads the account's history from the server (GET /transactions/remittance/mine) and saves it.
 * Returns the merged list, and failed: true when the server couldn't be reached (the saved list is
 * returned then). Demo mode has no server history, so it keeps the transfers saved on this phone.
 */
export async function refreshTransactions(): Promise<{ txs: Tx[]; failed: boolean }> {
  if (DEMO_MODE) return { txs: getTransactions(), failed: false };
  try {
    const rows = await fetchMyTransactions();
    localStorage.setItem(HISTORY_KEY, JSON.stringify(rows.map(fromServer)));
    return { txs: getTransactions(), failed: false };
  } catch {
    return { txs: getTransactions(), failed: true };
  }
}

export function getTransaction(id: string): Tx | undefined {
  return getTransactions().find((t) => t.id === id);
}

/* ── Rates ──────────────────────────────────────────────────────────────── */

// The website shows these two numbers as fixed values on its dashboard; used here only when the live CBE feed has none.
const WEB_CASH_BUYING = 146.5986;
const WEB_TRANSACTIONAL_SELLING = 149.5306;

function isLiveRate(usd: any, date?: string) {
  const value = Number(usd?.cash_buying ?? usd?.buying ?? currentExchangeRate.usdToEtb);
  if (!usd || !Number.isFinite(value) || value <= 0 || value === WEB_CASH_BUYING) return false;
  const age = date ? Date.now() - new Date(date).getTime() : Infinity;
  return age < 24 * 60 * 60 * 1000;
}

export function useRates() {
  const [state, setState] = useState({
    usdToEtb: 0,
    cashBuying: WEB_CASH_BUYING,
    selling: WEB_TRANSACTIONAL_SELLING,
    updated: "",
    loading: true,
    live: false,
  });

  const load = useCallback(async () => {
    await fetchAllExchangeRates().catch(() => undefined);
    setState(readRates());
  }, []);

  useEffect(() => {
    let active = true;
    fetchAllExchangeRates()
      .catch(() => undefined)
      .then(() => active && setState(readRates()));
    return () => {
      active = false;
    };
  }, []);

  return { ...state, reload: load };
}

/** Builds the rate card from what the website's rate code last fetched. */
function readRates() {
  const usd = lastCBEResponse?.exchange_rates?.find((r) => (r.currency?.currency_code ?? r.currency?.code) === "USD");
  return {
    usdToEtb: currentExchangeRate.usdToEtb || WEB_CASH_BUYING,
    cashBuying: usd?.cash_buying || WEB_CASH_BUYING,
    selling: usd?.transactional_selling || WEB_TRANSACTIONAL_SELLING,
    updated: lastCBEResponse?.date ?? "",
    loading: false,
    // "Live" only when the airX server returned a fresh USD rate. When it can't be reached, the website's
    // rate code fills in its built in reference value (146.5986), which must not be shown as live.
    live: isLiveRate(usd, lastCBEResponse?.date),
  };
}

export type BankRate = { code: string; name: string; usdToEtb: number; lastUpdate: Date };

export async function loadBankRates(): Promise<BankRate[]> {
  try {
    const map = await getBankExchangeRates();
    return Object.entries(map)
      .map(([code, v]) => ({ code, name: v.name, usdToEtb: v.usdToEtb, lastUpdate: v.lastUpdate }))
      .sort((a, b) => b.usdToEtb - a.usdToEtb);
  } catch {
    return [];
  }
}

export function timeAgo(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
