/**
 * Send money flow, ported from the website's pages in app/send/* (send, amount, recipient, review,
 * ach-checkout, airx-checkout, payment-gateway, success). Same sessionStorage keys, same checks,
 * same API calls in the same order. Only the screens are new.
 */
import { isPersonName } from "@/lib/validation";
import { API_ORIGIN } from "./platform/setup";
import { apiClient } from "./web/api-client";
import { calcFee, type PaymentMethod } from "./web/payment-fees";
import { DAILY_LIMIT_USD, getDailySpent, validateWithServer, recordWithServer, recordDailyTx } from "./web/daily-tx";
import { validateRecipientIdentifier } from "./web/recipient-validation";
import { getSavedRecipients, saveRecipient, type SavedRecipient } from "./web/saved-recipients";

export const FALLBACK_USD_TO_ETB = 146.5986;
/** Demo and preview builds: built-in sample answers may stand in for the server. Off in real builds. */
const SAMPLE_DATA_MODE = process.env.EXPO_PUBLIC_ENABLE_SAMPLE_DATA === "true";
export type { PaymentMethod };

export function toSafeNumber(value: unknown, fallback = 0) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

const ss = {
  get: (k: string) => sessionStorage.getItem(k),
  set: (k: string, v: string) => sessionStorage.setItem(k, v),
  json: <T = any>(k: string): T | null => {
    const raw = sessionStorage.getItem(k);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
};

export type Bank = {
  code: string;
  name: string;
  shortName?: string;
  logo?: string;
  settlementTime?: string;
  exchangeRate?: number;
  giftPercentage?: number;
  mastercardEnabled?: boolean;
  type: "bank" | "mobile_wallet";
};

export type Breakdown = {
  amount: number;
  fee: number;
  total: number;
  exchangeRate: number;
  convertedAmount: number;
  giftAmount: number;
  giftPercentage: number;
  totalReceivable: number;
  settlementTime?: string;
};

/* ── Step 1: bank (app/send/page.tsx) ───────────────────────────────────── */

export async function loadBanks(): Promise<{ banks: Bank[]; error?: string }> {
  const res = await apiClient.sendMoney.getBanks();
  if (res.success && Array.isArray(res.data)) return { banks: res.data as Bank[] };
  return { banks: [], error: res.error?.message };
}

export function selectBank(bank: Bank) {
  ss.set("remittance_selected_bank", JSON.stringify(bank));
}
export const getSelectedBank = () => ss.json<Bank>("remittance_selected_bank");

/* ── Step 2: amount (app/send/amount/page.tsx) ──────────────────────────── */

export function fallbackBreakdown(bank: Bank, amount: number): Breakdown {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const rate = toSafeNumber(bank.exchangeRate, FALLBACK_USD_TO_ETB) || FALLBACK_USD_TO_ETB;
  const converted = Number((safeAmount * rate).toFixed(2));
  const fee = Number((safeAmount > 100 ? safeAmount * 0.01 : 2.99).toFixed(2));
  return {
    amount: safeAmount,
    fee,
    total: Number((safeAmount + fee).toFixed(2)),
    exchangeRate: rate,
    convertedAmount: converted,
    giftAmount: 0,
    giftPercentage: 0,
    totalReceivable: converted,
    settlementTime: bank.settlementTime || "Within 30 minutes",
  };
}

/**
 * The server's quote for this amount. Returns null when the server can't give one, so a transfer is
 * never priced with the local estimate (sample data mode keeps the estimate instead).
 */
export async function liveBreakdown(bank: Bank, amount: number): Promise<Breakdown | null> {
  const base = fallbackBreakdown(bank, amount);
  const res = await apiClient.sendMoney.calculateFees(undefined, base.amount, "USD", bank.code);
  if (!res.success || !res.data) return SAMPLE_DATA_MODE ? base : null;
  const live = res.data as Record<string, unknown>;
  return {
    ...base,
    ...(res.data as object),
    exchangeRate: toSafeNumber(live.exchangeRate, base.exchangeRate) || base.exchangeRate,
    convertedAmount: toSafeNumber(live.convertedAmount, base.convertedAmount) || base.convertedAmount,
    giftAmount: toSafeNumber(live.giftAmount, 0),
    giftPercentage: toSafeNumber(live.giftPercentage, 0),
    totalReceivable: toSafeNumber(live.totalReceivable, base.convertedAmount) || base.convertedAmount,
    total: toSafeNumber(live.total, base.total),
    fee: toSafeNumber(live.fee, base.fee),
  };
}

/** Same limit checks as the website's handleNext. Returns an error message or null. */
export async function checkLimits(amount: number, token?: string): Promise<string | null> {
  if (!(amount > 0) || !Number.isFinite(amount)) return "amountEnterValid";
  const fmt = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n);
  const localCheck = () => {
    const remaining = Math.max(0, DAILY_LIMIT_USD - getDailySpent());
    if (amount > remaining) {
      return remaining <= 0
        ? "You have reached your daily transfer limit. Please try again after 24 hours."
        : `Amount exceeds your daily limit. You can send up to ${fmt(remaining)} more today.`;
    }
    return null;
  };
  if (token) {
    const result = await validateWithServer(amount, token);
    if (result) return result.allowed ? null : (result.violations[0] ?? "Transaction not allowed due to limit restrictions.");
    return localCheck();
  }
  return localCheck();
}

export function saveAmountStep(amount: string, breakdown: Breakdown, bank: Bank, method: PaymentMethod) {
  ss.set("remittance_send_amount", amount);
  ss.set("remittance_breakdown", JSON.stringify(breakdown));
  ss.set(
    "remittance_exchange_rate",
    String(
      toSafeNumber(breakdown.exchangeRate, toSafeNumber(bank.exchangeRate, FALLBACK_USD_TO_ETB)) ||
        toSafeNumber(bank.exchangeRate, FALLBACK_USD_TO_ETB)
    )
  );
  ss.set("remittance_payment_method", method);
}

export { calcFee };

/* ── Step 3: recipient (app/send/recipient/page.tsx) ────────────────────── */

export function savedRecipientsFor(bank: Bank): SavedRecipient[] {
  return getSavedRecipients()
    .filter((r) => r.bankCode === bank.code)
    .slice(0, 5);
}

export type ValidatedRecipient = {
  accountHolderName: string;
  accountNumber: string;
  bankName: string;
  bankCode: string;
  type: Bank["type"];
  mastercardEnabled: boolean;
  [k: string]: any;
};

/** Asks the server directly and never invents a result. A network failure is an error, not a pass. */
async function validateRecipientStrict(payload: {
  bankCode: string;
  accountNumber: string;
  accountType: string;
}): Promise<{ success: boolean; data?: any; error?: { message?: string } }> {
  try {
    const r = await fetch("/api/v1/remittances/bank-account-lookup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json: any = await r.json().catch(() => null);
    const data = json?.data ?? json;
    if (r.ok && data && data.accountHolderName) return { success: true, data };
    if (r.status === 404) return { success: false, error: { message: "Receiver account not found" } };
    return { success: false, error: { message: json?.error?.message || json?.message || "" } };
  } catch {
    return { success: false, error: { message: "" } };
  }
}

export async function validateRecipient(
  bank: Bank,
  accountNumber: string
): Promise<{ data?: ValidatedRecipient; errorKey?: string; message?: string }> {
  const accountType = bank.type === "mobile_wallet" ? "mobile_wallet" : "bank";
  const validation = validateRecipientIdentifier(accountNumber, accountType);
  if (!validation.isValid) return { errorKey: validation.errorKey || "recipientUnableVerify" };
  const payload = { bankCode: bank.code, accountNumber: validation.sanitizedValue, accountType };
  // Safety: the website's client accepts ANY account (with a made up name) when the server can't be
  // reached. Outside sample data mode the app only trusts a real answer from the airX server.
  const res = SAMPLE_DATA_MODE ? await apiClient.sendMoney.validateRecipient(undefined, payload) : await validateRecipientStrict(payload);
  if (validation.sanitizedValue === "0000000000") return { errorKey: "recipientAccountNotFound" };
  if (res.success && res.data) {
    return {
      data: {
        ...(res.data as object),
        bankName: bank.name,
        bankCode: bank.code,
        type: bank.type,
        mastercardEnabled: bank.mastercardEnabled !== false,
      } as ValidatedRecipient,
    };
  }
  const raw = res.error?.message || "";
  if (/not found/i.test(raw)) return { errorKey: "recipientAccountNotFound" };
  const technical = /uuid|invalid.*syntax|query.*failed|typeorm|database|internal server|pg\s/i.test(raw);
  return technical || !raw ? { errorKey: "recipientUnableVerify" } : { message: raw };
}

export function confirmRecipient(v: ValidatedRecipient, remember: boolean) {
  if (remember) {
    saveRecipient({
      name: v.accountHolderName,
      bankCode: v.bankCode,
      bankName: v.bankName,
      accountNumber: v.accountNumber,
      accountHolderName: v.accountHolderName,
      currency: "ETB",
      destinationCountry: "ET",
    });
  }
  ss.set("remittance_send_recipient", JSON.stringify({ id: "new", name: v.accountHolderName, accountNumber: v.accountNumber }));
  ss.set("remittance_send_bank_data", JSON.stringify(v));
}

/* ── Step 4: review (app/send/review/page.tsx) ──────────────────────────── */

export type ReviewData = {
  amount: number;
  recipient: { id: string; name: string; accountNumber: string };
  bankData: ValidatedRecipient;
  exchangeRate: number;
  breakdown: Breakdown | null;
  paymentMethod: PaymentMethod;
  purpose: string;
};

export function loadReview(): ReviewData | null {
  const amount = ss.get("remittance_send_amount");
  const recipient = ss.json("remittance_send_recipient");
  const bankData = ss.json<ValidatedRecipient>("remittance_send_bank_data");
  if (!amount || !recipient || !bankData) return null;
  const stored = ss.get("remittance_payment_method");
  let method: PaymentMethod =
    stored === "mastercard" || stored === "visa" || stored === "wallet_balance" || stored === "ach" ? stored : "mastercard";
  if (bankData.mastercardEnabled === false && method !== "wallet_balance" && method !== "ach") method = "ach";
  return {
    amount: toSafeNumber(amount, 0),
    recipient,
    bankData,
    exchangeRate: toSafeNumber(ss.get("remittance_exchange_rate"), FALLBACK_USD_TO_ETB) || FALLBACK_USD_TO_ETB,
    breakdown: ss.json<Breakdown>("remittance_breakdown"),
    paymentMethod: method,
    purpose: ss.get("remittance_send_purpose") || "Family Support",
  };
}

export function reviewTotals(d: ReviewData, method: PaymentMethod) {
  const fee = calcFee(d.amount, method);
  const receivingEtb = d.amount * d.exchangeRate;
  return {
    fee,
    total: d.amount + fee,
    receiveTotal: toSafeNumber(d.breakdown?.totalReceivable, receivingEtb) || receivingEtb,
    giftAmount: toSafeNumber(d.breakdown?.giftAmount, 0),
  };
}

/** Regulation E pre-payment disclosure (non-blocking, like the website). */
export async function createDisclosure(d: ReviewData, method: PaymentMethod, token?: string) {
  if (!token) return null;
  const existing = ss.get("remittance_disclosure_token");
  if (existing) return { token: existing, deadline: null as Date | null };
  const { fee, receiveTotal } = reviewTotals(d, method);
  try {
    const res = await apiClient.customer.disclosures.create(
      {
        send_amount_usd: d.amount,
        exchange_rate: d.exchangeRate,
        destination_currency: (d.bankData as any)?.currency || "ETB",
        destination_country: (d.bankData as any)?.destinationCountry || "ET",
        fees_usd: fee,
        taxes_usd: 0,
        transfer_amount_foreign: receiveTotal,
      },
      token
    );
    if (res.success && res.data?.disclosure_token) {
      ss.set("remittance_disclosure_token", res.data.disclosure_token);
      return {
        token: res.data.disclosure_token as string,
        deadline: res.data.cancellation_deadline ? new Date(res.data.cancellation_deadline) : null,
      };
    }
  } catch {}
  return null;
}

export function acknowledgeDisclosure(disclosureToken: string | null, token?: string) {
  if (disclosureToken) apiClient.customer.disclosures.acknowledge(disclosureToken, token).catch(() => {});
}

export async function cancelDisclosure(disclosureToken: string | null, token?: string) {
  if (disclosureToken && token) {
    await apiClient.customer.disclosures.cancel(disclosureToken, token).catch(() => {});
    sessionStorage.removeItem("remittance_disclosure_token");
  }
}

/** Amount at which the sender is asked for their reason (same line the website uses for source of funds). */
export const LARGE_TRANSFER_USD = 3000;

/** Reasons offered for large transfers. The English value is what goes to the server; key is the label. */
export const TRANSFER_PURPOSES = [
  { value: "Family Support", key: "appPurposeFamily" },
  { value: "Education", key: "appPurposeEducation" },
  { value: "Medical Expenses", key: "appPurposeMedical" },
  { value: "Living Expenses", key: "appPurposeLiving" },
  { value: "Gift", key: "appPurposeGift" },
  { value: "Savings or Investment", key: "appPurposeSavings" },
  { value: "Business", key: "appPurposeBusiness" },
  { value: "Other", key: "appPurposeOther" },
] as const;

export const SOURCE_OF_FUNDS = [
  { value: "employment_income", label: "Employment Income (salary/wages)" },
  { value: "business_income", label: "Business Income" },
  { value: "savings", label: "Personal Savings" },
  { value: "investment", label: "Investment Returns" },
  { value: "gift", label: "Gift" },
  { value: "inheritance", label: "Inheritance" },
  { value: "other", label: "Other" },
];

/** Screening + initiate, same as the website's handleInitiateWith. */
export async function initiateTransfer(
  d: ReviewData,
  method: PaymentMethod,
  purpose: string,
  sourceOfFunds: string,
  token?: string
): Promise<{ transactionId?: string; error?: string; warning?: string }> {
  let warning: string | undefined;
  const recipientName = d.bankData?.accountHolderName || d.recipient?.name;
  if (recipientName) {
    try {
      const screen = await apiClient.customer.screenBeneficiary(recipientName, "ET", token);
      if (screen.success && screen.data?.status === "confirmed_match") {
        return { error: "Transfer blocked: recipient name matches OFAC sanctions list." };
      }
      if (screen.success && screen.data?.status === "potential_match") {
        warning = "Recipient name flagged for compliance review. Transfer will proceed but may be delayed.";
      }
    } catch {}
  }
  const { fee } = reviewTotals(d, method);
  const res = await apiClient.sendMoney.initiate(undefined, {
    recipientId: d.recipient.id,
    amount: d.amount,
    currency: "USD",
    bank: d.bankData.bankCode,
    exchangeRate: d.exchangeRate,
    fee,
    purpose,
    paymentMethod: method,
    recipientName: d.bankData.accountHolderName,
    recipientAccountNumber: d.bankData.accountNumber,
    recipientBankName: d.bankData.bankName,
  });
  if (res.success && res.data) {
    ss.set("remittance_txn_id", res.data.transactionId);
    // uuid of the transactions row — required by /transfers/:id/checkout-session.
    if (res.data.transferId) ss.set("remittance_transfer_id", res.data.transferId);
    ss.set("remittance_payment_method", method);
    ss.set("remittance_send_purpose", purpose);
    if (d.amount >= 3000) ss.set("remittance_source_of_funds", sourceOfFunds);
    return { transactionId: res.data.transactionId, warning };
  }
  return { error: friendlyError(res.error?.message || "Initiation failed"), warning };
}

/* ── Step 4b: transaction OTP — proof-of-possession for card/ACH sends ──────
 *
 * Cash senders go through KYC instead; everyone paying by card or bank confirms
 * each transfer with a one-time code. This is the chargeback defence: the code
 * ties the sender's registered phone/email to the authorization while the funds
 * are still in T+1/T+2 settlement.
 */
export type OtpChannel = "sms" | "email";

export async function resendTransactionOtp(transactionId: string, channel: OtpChannel, token?: string) {
  const res = await apiClient.sendMoney.resendOTP(transactionId, token, channel);
  if (!res.success) throw new Error(res.error?.message || "Could not resend the code");
  return res.data;
}

export type ConfirmOtpResult = {
  nextStep?: string;
  checkoutUrl?: string;
  paymentGatewayUrl?: string;
  paymentMethod?: string;
  verified?: boolean;
};

export async function confirmTransactionOtp(transactionId: string, otp: string, token?: string): Promise<ConfirmOtpResult> {
  if (!/^\d{6}$/.test(otp)) throw new Error("Enter the 6-digit code.");
  const res = await apiClient.sendMoney.confirm(token, transactionId, otp);
  if (!res.success || !res.data) throw new Error(res.error?.message || "Invalid or expired code");
  return res.data as ConfirmOtpResult;
}

/* ── Step 4c: MPGS hosted checkout (card funding) ─────────────────────────────
 *
 * Cards are charged through the backend's Mastercard hosted-checkout flow:
 *   POST /transfers/:uuid/checkout-session -> { sessionId }
 *   GET  /transfers/:uuid/checkout-launch  -> 302 to the MPGS payment page
 * The payment page runs in a WebView and MPGS redirects back through
 * /api/v1/payment/result (public) which verifies + captures server-side, then
 * redirects to /transfer/success or /transfer/failed — the screen intercepts
 * those navigations to finish the flow.
 */
export function mpgsTransferId(): string | null {
  return ss.get("remittance_transfer_id");
}

export function mpgsCheckoutLaunchUrl(): string | null {
  const id = mpgsTransferId();
  if (!id || !API_ORIGIN) return null;
  return `${API_ORIGIN}/api/v1/transfers/${id}/checkout-launch`;
}

/** True when a navigation URL is the backend's hosted-checkout result page. */
export function mpgsResultFromUrl(url: string): "success" | "failed" | null {
  if (!url) return null;
  if (url.includes("/transfer/success")) return "success";
  if (url.includes("/transfer/failed")) return "failed";
  return null;
}

export async function createMpgsCheckoutSession(token?: string, customerEmail?: string) {
  const id = mpgsTransferId();
  if (!id) throw new Error("Transfer record missing — please restart the send flow.");
  const res = await apiClient.sendMoney.createMpgsCheckoutSession(id, token, customerEmail);
  if (!res.success || !res.data?.sessionId) {
    throw new Error(res.error?.message || "Could not open secure card checkout.");
  }
  return res.data.sessionId;
}

/** Shows a plain message instead of the client's technical connection errors. */
export function friendlyError(message?: string) {
  if (!message || /cooldown|failed to connect|timed ?out|econnrefused|enotfound|econnreset|network|backend/i.test(message)) {
    return "We couldn't reach airX right now. Please check your connection and try again in a few seconds.";
  }
  return message;
}

/* ── Step 5: checkout (ach-checkout, airx-checkout, payment-gateway) ───── */

export function abaChecksum(routing: string): boolean {
  if (routing.length !== 9) return false;
  const w = [3, 7, 1, 3, 7, 1, 3, 7, 1];
  const sum = routing.split("").reduce((s, d, i) => s + parseInt(d) * w[i], 0);
  return sum % 10 === 0;
}

async function disburse(transactionId: string): Promise<string | null> {
  const res = await apiClient.sendMoney.disburse(transactionId);
  if (!res.success || (res.data?.status && res.data.status !== "completed")) {
    throw new Error(res.error?.message || "Disbursement failed");
  }
  if (res.data?.referenceNumber) ss.set("remittance_receipt_code", res.data.referenceNumber);
  return res.data?.referenceNumber ?? null;
}

export async function payWithAch(
  transactionId: string,
  bank: { routingNumber: string; accountNumber: string; accountType: "checking" | "savings"; accountHolderName: string }
) {
  const ach = await apiClient.sendMoney.processACH(transactionId, { ...bank, accountHolderName: bank.accountHolderName.trim() });
  if (!ach.success) throw new Error(ach.error?.message || "ACH authorization failed");
  return disburse(transactionId);
}

export const WALLET_COUNTRIES = [
  { value: "USA", label: "USA", dialCode: "+1", placeholder: "2025550147", minLength: 10, maxLength: 10 },
  { value: "CAD", label: "Canada", dialCode: "+1", placeholder: "4165550199", minLength: 10, maxLength: 10 },
  { value: "UAE", label: "UAE", dialCode: "+971", placeholder: "0501234567", minLength: 9, maxLength: 10 },
  { value: "SAU", label: "Saudi Arabia", dialCode: "+966", placeholder: "0551234567", minLength: 9, maxLength: 10 },
] as const;
export type WalletCountry = (typeof WALLET_COUNTRIES)[number]["value"];

export async function sendWalletCode(transactionId: string, phone: string, country: WalletCountry) {
  const verify = await apiClient.sendMoney.verifyAirxWalletAccount(phone, country);
  if (!verify.success || !verify.data) throw new Error(verify.error?.message || "Wallet account verification failed");
  localStorage.setItem("airx_wallet_phone", verify.data.walletPhone);
  localStorage.setItem("airx_wallet_country", verify.data.walletCountry);
  const push = await apiClient.sendMoney.sendAirxWalletPush(transactionId, verify.data.walletPhone, verify.data.walletCountry);
  if (!push.success) throw new Error(push.error?.message || "Failed to send wallet OTP notification");
  return { sentTo: (push.data as any)?.recipient || verify.data.walletPhone, holder: verify.data.accountHolder };
}

export async function payWithWallet(transactionId: string, otp: string) {
  if (!/^\d{6}$/.test(otp)) throw new Error("Enter the 6-digit wallet OTP code.");
  const res = await apiClient.sendMoney.processAirxWalletCheckout(transactionId, otp);
  if (!res.success || res.data?.status !== "authorized") throw new Error(res.error?.message || "Wallet OTP verification failed");
  return disburse(transactionId);
}

export function validateCard(card: { name: string; number: string; expiry: string; cvv: string; country: string }) {
  const errors: Partial<Record<keyof typeof card, string>> = {};
  if (!card.name.trim()) errors.name = "paymentErrorCardholderRequired";
  else if (!isPersonName(card.name)) errors.name = "paymentErrorCardholderInvalid";
  if (!card.country) errors.country = "paymentErrorCountryRequired";
  if (!card.number.replace(/\D/g, "")) errors.number = "paymentErrorCardNumberRequired";
  if (!/^\d{2}\/\d{2}$/.test(card.expiry)) errors.expiry = "Enter expiry in MM/YY format.";
  else {
    const [m, y] = card.expiry.split("/");
    const month = Number(m);
    const expiryDate = new Date(Number(`20${y}`), month, 0, 23, 59, 59, 999);
    if (!(month >= 1 && month <= 12) || Number.isNaN(expiryDate.getTime())) errors.expiry = "paymentErrorExpiryInvalid";
    else if (expiryDate < new Date()) errors.expiry = "paymentErrorCardExpired";
  }
  if (card.cvv.length < 3 || card.cvv.length > 4) errors.cvv = "paymentErrorCvvLength";
  return errors;
}

export async function payWithCard(transactionId: string) {
  // Same as the website: card details are checked on the device; only the transaction id is sent.
  const auth = await apiClient.sendMoney.processPaymentGateway(transactionId);
  if (!auth.success || auth.data?.status !== "authorized") throw new Error(auth.error?.message || "Payment authorization failed");
  return disburse(transactionId);
}

/* ── Step 6: success (app/send/success/page.tsx) ────────────────────────── */

export type Receipt = {
  txnId: string;
  amount: number;
  fee: number;
  exchangeRate: number;
  etbAmount: number;
  giftAmount: number;
  recipientName: string;
  bankName: string;
  bankCode: string;
  accountNumber: string;
  paymentMethod: string;
  receiptCode: string;
  date: string;
};

/** Builds the receipt, records the transfer like the website, then clears the flow. */
export function completeTransfer(token?: string): Receipt | null {
  const amount = ss.get("remittance_send_amount");
  const txnId = ss.get("remittance_txn_id");
  // A second mount of the success screen gets the same receipt instead of an empty page.
  if (!amount || !txnId) return ss.json<Receipt>("airx_last_receipt");
  const recipient = ss.json<any>("remittance_send_recipient") || {};
  const bankData = ss.json<any>("remittance_send_bank_data") || {};
  const breakdown = ss.json<Breakdown>("remittance_breakdown");
  const rate = toSafeNumber(ss.get("remittance_exchange_rate"), breakdown?.exchangeRate ?? FALLBACK_USD_TO_ETB);
  const paymentMethod = ss.get("remittance_payment_method") || "ach";
  const amountNum = parseFloat(amount);
  const etbAmount = breakdown?.totalReceivable ?? breakdown?.convertedAmount ?? amountNum * rate;
  const fee = breakdown?.fee ?? (amountNum > 100 ? amountNum * 0.01 : 2.99);
  const receiptCode =
    ss.get("remittance_receipt_code") ||
    `RCPT-${txnId
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(-8)
      .toUpperCase()}`;
  const senderName = ss.get("remittance_sender_name") || "";

  const receipt: Receipt = {
    txnId,
    amount: amountNum,
    fee,
    exchangeRate: rate,
    etbAmount,
    giftAmount: toSafeNumber(breakdown?.giftAmount, 0),
    recipientName: recipient.name || bankData.accountHolderName || "",
    bankName: bankData.bankName || "",
    bankCode: bankData.bankCode || "",
    accountNumber: bankData.accountNumber || "",
    paymentMethod,
    receiptCode,
    date: new Date().toISOString(),
  };

  try {
    localStorage.setItem(`remittance_receipt_${txnId}`, JSON.stringify(receipt));
  } catch {}

  if (token && amountNum > 0) {
    const travelRule =
      amountNum >= 3000
        ? {
            recipient_name: bankData.accountHolderName || recipient.name,
            recipient_account: bankData.accountNumber,
            destination_country: "ET",
          }
        : undefined;
    recordWithServer(amountNum, txnId, token, travelRule).then((ok) => {
      if (!ok) recordDailyTx(amountNum);
    });
    apiClient.sendMoney
      .finalizeTransaction(
        {
          transactionId: txnId,
          amount: amountNum,
          fee,
          paymentMethod: paymentMethod as any,
          exchangeRate: rate,
          etbAmount,
          bankData,
          recipient,
          receiptCode,
          senderName,
        },
        token
      )
      .catch(() => {});
    const disclosureToken = ss.get("remittance_disclosure_token");
    if (disclosureToken) {
      apiClient.customer.disclosures.complete(disclosureToken, txnId, token).catch(() => {});
      sessionStorage.removeItem("remittance_disclosure_token");
    }
  }

  [
    "remittance_send_amount",
    "remittance_breakdown",
    "remittance_exchange_rate",
    "remittance_send_recipient",
    "remittance_send_bank_data",
    "remittance_selected_bank",
    "remittance_txn_id",
    "remittance_transfer_id",
    "remittance_payment_method",
    "remittance_send_purpose",
    "remittance_sender_name",
    "remittance_receipt_code",
  ].forEach((k) => sessionStorage.removeItem(k));
  ss.set("airx_last_receipt", JSON.stringify(receipt));

  return receipt;
}
