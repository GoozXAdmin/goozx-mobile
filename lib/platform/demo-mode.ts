/**
 * DEMO MODE: for trying the app with no airX server (Expo Go on a phone, or the browser preview).
 * Only active when EXPO_PUBLIC_DEMO_MODE=true. Real builds (eas.json) keep it off.
 *
 * It acts like a small airX server: it remembers the accounts you create and checks passwords,
 * keeps each account's identity verification (approved about 20 seconds after submitting),
 * and answers recipient lookup and bill pay with sample data. Every other call answers "not found",
 * which makes the website's own sample data (EXPO_PUBLIC_ENABLE_SAMPLE_DATA) fill the screens.
 * Data is saved on the device (AsyncStorage), so it survives closing the app.
 * Ready made accounts (password Demo1234!): verified@airx.test (already verified) and new@airx.test.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

export const DEMO_MODE = process.env.EXPO_PUBLIC_DEMO_MODE === "true";
export const DEMO_PASSWORD = "Demo1234!";
/** Sample recipient accounts the demo server knows (any bank). Every other number is "not found". */
export const DEMO_RECIPIENTS: Record<string, string> = {
  "1000234567890": "Tigist Alemu",
  "1000112233445": "Dawit Bekele",
  "0911234567": "Hanna Girma",
};
const STORE_KEY = "airx_demo_state_v1";

type Kyc = { email: boolean; identity: any; address: any; docs: any[]; submitted: string | null; n: number; approved?: boolean };
type Account = { id: string; email: string; password: string; first: string; last: string; phone: string; kyc: Kyc };
type State = { accounts: Record<string, Account>; current: string | null };

const newKyc = (): Kyc => ({ email: false, identity: null, address: null, docs: [], submitted: null, n: 0 });
const seed = (): State => ({
  current: null,
  accounts: {
    "verified@airx.test": {
      id: "CUS-10001",
      email: "verified@airx.test",
      password: DEMO_PASSWORD,
      first: "Abebe",
      last: "Kebede",
      phone: "+14085550142",
      kyc: { ...newKyc(), email: true, approved: true },
    },
    "new@airx.test": {
      id: "CUS-10002",
      email: "new@airx.test",
      password: DEMO_PASSWORD,
      first: "Hana",
      last: "Tesfaye",
      phone: "+14085550177",
      kyc: newKyc(),
    },
  },
});

/** A demo error, shaped like the gateway's error envelope. */
class DemoError {
  constructor(
    public status: number,
    public message: string
  ) {}
}

type Body = any;

const field = (body: Body, key: string): any => {
  if (!body) return undefined;
  if (typeof body.get === "function") return body.get(key); // browser FormData
  if (Array.isArray(body._parts)) return body._parts.find((p: any[]) => p[0] === key)?.[1]; // React Native FormData
  return body[key];
};

function install() {
  const g: any = globalThis as any;
  let state: State = seed();
  let lastBill = { usd: 25, fee: 1.24, ref: "REF" };
  const loaded = AsyncStorage.getItem(STORE_KEY)
    .then((raw) => {
      if (raw) state = { ...seed(), ...JSON.parse(raw), accounts: { ...seed().accounts, ...JSON.parse(raw).accounts } };
    })
    .catch(() => {});
  const save = () => AsyncStorage.setItem(STORE_KEY, JSON.stringify(state)).catch(() => {});

  const me = (): Account | null => (state.current ? (state.accounts[state.current] ?? null) : null);
  const kycOf = (): Kyc => me()?.kyc ?? newKyc();
  const approvedNow = (k: Kyc) => !!k.approved || (!!k.submitted && Date.now() - new Date(k.submitted).getTime() > 20000);
  const kycStatus = (k: Kyc) => (approvedNow(k) ? "approved" : k.submitted ? "pending" : "not_submitted");

  const snapshot = () => {
    const kyc = kycOf();
    const govDone = ["passport", "national_id", "drivers_license", "residence_permit", "other"].some((t) => {
      const sides = kyc.docs.filter((d) => d.document_type === t).map((d) => d.document_side);
      if (!sides.length) return false;
      return !["national_id", "drivers_license", "residence_permit"].includes(t) || (sides.includes("front") && sides.includes("back"));
    });
    return {
      progress: { email_verified: kyc.email, kyc_submitted: !!kyc.identity, address_added: !!kyc.address, all_documents_uploaded: govDone },
      compliance_status: approvedNow(kyc) ? "approved" : kyc.submitted ? "pending_review" : "pending",
      kyc_submitted_at: kyc.submitted,
      documents: kyc.docs,
      identity: kyc.identity,
      address: kyc.address,
    };
  };

  const svc = (code: string, name: string, min: number, max: number) => ({
    id: code.toLowerCase(),
    code,
    name,
    category: "utility",
    providerCode: code,
    referencePattern: "",
    minAmountUSD: min,
    maxAmountUSD: max,
    supportedBankCodes: [],
    isActive: true,
  });

  const route = (method: string, path: string, body: Body): any => {
    const ob = path.match(/^\/onboarding\/([^/]+)\/([a-z]+)(?:\/([^/]+))?/);
    if (ob && !["register", "verify-email", "resend-otp"].includes(ob[1])) {
      const part = ob[2];
      const kyc = kycOf();
      queueMicrotask(save);
      if (part === "snapshot") return snapshot();
      if (part === "kyc") return ((kyc.identity = body || {}), { message: "saved" });
      if (part === "address") {
        if (method !== "GET") kyc.address = body || {};
        return kyc.address || {};
      }
      if (part === "documents" && method === "POST") {
        const d = {
          document_id: `doc${++kyc.n}`,
          document_type: field(body, "document_type") || "passport",
          document_side: field(body, "document_side") || "front",
          file_name: "id.jpg",
        };
        kyc.docs.push(d);
        return d;
      }
      if (part === "documents" && method === "DELETE")
        return ((kyc.docs = kyc.docs.filter((x) => x.document_id !== ob[3])), { message: "deleted" });
      if (part === "documents") return kyc.docs;
      if (part === "precheck") return { ok: true, errors: [] };
      if (part === "submit") {
        kyc.submitted = new Date().toISOString();
        return { success: true, submitted_at: kyc.submitted, reference: "a3f9c2d1e8b7", already_submitted: false };
      }
    }
    if (path.startsWith("/bill-payment/checkout/")) {
      const bp = path.split("?")[0].replace("/bill-payment/checkout/", "");
      if (bp === "init")
        return {
          services: [
            svc("AIRTIME", "Airtime", 1, 200),
            svc("ELECTRIC_BILL", "Electric bill", 5, 1500),
            svc("WATERBILL", "Water bill", 5, 800),
            svc("SCHOOL_FEES", "School fees", 20, 5000),
            svc("DSTV", "DStv", 5, 300),
            svc("ETHIOPIAN_AIRLINES", "Ethiopian Airlines", 50, 5000),
            svc("FUEL", "Fuel", 10, 1000),
            svc("US_VISA", "US visa", 100, 1000),
            svc("HOUSING", "Housing", 50, 5000),
            svc("TAX", "Tax", 10, 5000),
          ],
          banks: [
            { id: "CBE", code: "CBE", name: "Commercial Bank of Ethiopia", rate: 156.42, currency: "ETB" },
            { id: "AWASH", code: "AWASH", name: "Awash Bank", rate: 157.1, currency: "ETB" },
            { id: "DASHEN", code: "DASHEN", name: "Dashen Bank", rate: 156.95, currency: "ETB" },
          ],
        };
      if (bp === "verify") {
        const rates: Record<string, number> = { CBE: 156.42, AWASH: 157.1, DASHEN: 156.95 };
        const r = rates[body?.bankId] || 156.42;
        const usd = Number(body?.amountUSD) || 25;
        const fee = Math.round((0.99 + usd * 0.01) * 100) / 100;
        lastBill = { usd, fee, ref: body?.reference };
        return {
          verificationId: `ver_${Date.now()}`,
          expiresAt: new Date(Date.now() + 600000).toISOString(),
          reference: body?.reference,
          customerName: "Almaz Bekele",
          amounts: {
            amountUSD: usd,
            feeUSD: fee,
            totalUSD: Math.round((usd + fee) * 100) / 100,
            exchangeRate: r,
            amountLocal: Math.round(usd * r * 100) / 100,
            localCurrency: "ETB",
          },
        };
      }
      if (bp === "resend-otp") return { message: "OTP resent successfully." };
      if (bp === "confirm")
        return {
          receiptNumber: `BP${String(Date.now()).slice(-8)}`,
          transactionId: `bt_${Date.now()}`,
          status: "PAID",
          paidAt: new Date().toISOString(),
          reference: lastBill.ref,
          amountUSD: lastBill.usd,
          feeUSD: lastBill.fee,
          totalUSD: Math.round((lastBill.usd + lastBill.fee) * 100) / 100,
        };
    }
    if (path.startsWith("/customers/profile")) {
      const st = kycStatus(kycOf());
      return { kycStatus: st, status: st === "approved" ? "active" : "pending" };
    }
    if (path.startsWith("/onboarding/resend-otp")) return { message: "Verification code sent", otp: "123456" };
    if (path.startsWith("/auth/customer/login")) {
      const key = String(body?.email ?? "")
        .trim()
        .toLowerCase();
      const acct =
        state.accounts[key] ??
        Object.values(state.accounts).find((a) => a.phone && a.phone === String(body?.email ?? "").replace(/\s/g, ""));
      if (!acct || acct.password !== String(body?.password ?? "")) throw new DemoError(401, "Invalid email or password");
      state.current = acct.email;
      save();
      return {
        access_token: `demo-token-${acct.id}`,
        refresh_token: "demo-refresh",
        expires_in: 3600,
        customer_id: acct.id,
        email: acct.email,
        first_name: acct.first,
        last_name: acct.last,
        phone_number: acct.phone,
        kyc_status: kycStatus(acct.kyc),
      };
    }
    if (path.startsWith("/onboarding/register")) {
      const email = String(body?.email ?? "")
        .trim()
        .toLowerCase();
      if (state.accounts[email]) throw new DemoError(409, "An account with this email already exists");
      const n = Object.keys(state.accounts).length + 10001;
      state.accounts[email] = {
        id: `CUS-${n}`,
        email,
        password: String(body?.password ?? ""),
        first: body?.first_name ?? "",
        last: body?.last_name ?? "",
        phone: body?.phone_number ?? "",
        kyc: newKyc(),
      };
      save();
      return { customer_id: `CUS-${n}`, email, otp_code: "123456" };
    }
    if (path.startsWith("/onboarding/verify-email")) {
      const email = String(body?.email ?? "")
        .trim()
        .toLowerCase();
      const acct = state.accounts[email] ?? me();
      if (acct) acct.kyc.email = true;
      save();
      return { verified: true, message: "Email verified" };
    }
    if (path.startsWith("/auth/customer/forgot-password")) {
      if (
        !state.accounts[
          String(body?.email ?? "")
            .trim()
            .toLowerCase()
        ]
      )
        throw new DemoError(404, "No account found with this email");
      return { message: "Code sent", otp_code: "123456" };
    }
    if (path.startsWith("/auth/customer/reset-password")) {
      const acct =
        state.accounts[
          String(body?.email ?? "")
            .trim()
            .toLowerCase()
        ];
      if (!acct) throw new DemoError(404, "No account found with this email");
      acct.password = String(body?.new_password ?? acct.password);
      save();
      return { message: "Password updated" };
    }
    // New path first; the old one is kept so older code paths still get the demo answer.
    if (path.startsWith("/remittances/bank-account-lookup") || path.startsWith("/send/validate-recipient")) {
      // Like the backend's test list: only known sample accounts exist; anything else is "not found".
      const num = String(body?.accountNumber ?? "").replace(/\D/g, "");
      const name = DEMO_RECIPIENTS[num];
      if (!name) throw new DemoError(404, "Receiver account not found");
      return { success: true, accountNumber: num, bankCode: body?.bankCode, accountHolderName: name, verified: true };
    }
    return null;
  };

  const realFetch = g.fetch.bind(g);
  g.fetch = (input: any, init?: any) => {
    const url: string = typeof input === "string" ? input : (input?.url ?? String(input));
    const i = url.indexOf("/api/v1");
    if (i === -1) return realFetch(input, init);
    const path = url.slice(i + 7);
    const method = String(init?.method || "GET").toUpperCase();
    let body: Body = null;
    try {
      body = init?.body ? (typeof init.body === "string" ? JSON.parse(init.body) : init.body) : null;
    } catch {
      body = null;
    }
    return loaded.then(
      () =>
        new Promise((resolve) =>
          setTimeout(() => {
            let status = 200;
            let payload: any;
            try {
              const out = route(method, path, body);
              if (out === null || out === undefined) {
                status = 404;
                payload = { success: false, message: "Not found", error: { message: "Not found" } };
              } else payload = { success: true, data: out };
            } catch (e) {
              const err = e instanceof DemoError ? e : new DemoError(500, "Demo server error");
              status = err.status;
              payload = { success: false, message: err.message, error: { message: err.message } };
            }
            resolve(new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } }));
          }, 300)
        )
    );
  };
}

if (DEMO_MODE) install();
