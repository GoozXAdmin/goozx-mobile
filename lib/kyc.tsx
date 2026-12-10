/**
 * Identity verification (KYC). A phone port of the website's src/app/onboarding/page.tsx handlers:
 * same endpoints (apiClient.onboarding), same payloads (buildKycPayload / buildAddressPayload),
 * same validation rules and the same CIP pre check before the final submit.
 */
import { isPersonName } from "@/lib/validation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform } from "react-native";
import { apiClient } from "./web/api-client";
import {
  KYC_SOURCE_PLATFORM,
  addressFormAliases,
  buildAddressPayload,
  buildKycPayload,
  defaultAddressForm,
  defaultKycForm,
  extractDocuments,
  governmentIdDocumentTypes,
  hasAnyGovernmentId,
  isTwoSidedDocumentType,
  kycFormAliases,
  normalizeFormValues,
  type AddressForm,
  type KycForm,
} from "./web/onboarding-data";
import { useAuth } from "./auth-context";

export type KycDoc = { document_id: string; document_type: string; document_side?: string; file_name?: string; [k: string]: any };
export type Precheck = { ok: boolean; errors: string[] } | null;
export type Submission = { submitted_at: string; reference: string; already_submitted: boolean } | null;
export type IdErrors = Partial<Record<keyof KycForm | "gov_id", string>>;

/** A photo from the camera or library, ready to upload. */
export type PickedFile = { uri: string; name: string; type: string; size?: number; file?: Blob };

type Ctx = {
  loading: boolean;
  customerId?: string;
  kycForm: KycForm;
  setKycForm: (f: KycForm | ((f: KycForm) => KycForm)) => void;
  addressForm: AddressForm;
  setAddressForm: (f: AddressForm | ((f: AddressForm) => AddressForm)) => void;
  documents: KycDoc[];
  thumbs: Record<string, string>;
  done: { email: boolean; identity: boolean; address: boolean; documents: boolean };
  submission: Submission;
  precheck: Precheck;
  approved: boolean;
  nextStep: "email" | "identity" | "address" | "documents" | "review";
  refresh: () => Promise<void>;
  sendEmailCode: () => Promise<{ ok: boolean; message?: string; already?: boolean; devCode?: string }>;
  confirmEmailCode: (code: string) => Promise<{ ok: boolean; message?: string }>;
  saveIdentity: () => Promise<{ ok: boolean; errors?: IdErrors; message?: string }>;
  saveAddress: () => Promise<{ ok: boolean; message?: string }>;
  uploadDocument: (type: string, side: string, file: PickedFile) => Promise<{ ok: boolean; message?: string }>;
  deleteDocument: (id: string) => Promise<{ ok: boolean; message?: string }>;
  runPrecheck: () => Promise<void>;
  submitForReview: () => Promise<{ ok: boolean; message?: string }>;
};

const KycContext = createContext<Ctx | undefined>(undefined);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function sidesByType(documents: KycDoc[]) {
  const map = new Map<string, Set<string>>();
  documents.forEach((doc) => {
    const type = String(doc.document_type);
    const side = String(doc.document_side || "").toLowerCase();
    if (!map.has(type)) map.set(type, new Set());
    const sides = map.get(type)!;
    if (side === "both") {
      sides.add("front");
      sides.add("back");
    } else if (side) sides.add(side);
  });
  return map;
}

/** Same rule as the website's requiredDocs for personal customers. */
export function governmentIdComplete(documents: KycDoc[]) {
  const types = new Set(documents.map((d) => String(d.document_type)));
  const sides = sidesByType(documents);
  return governmentIdDocumentTypes.some((type) => {
    if (!types.has(type)) return false;
    if (isTwoSidedDocumentType(type)) {
      const s = sides.get(type);
      return !!s && s.has("front") && s.has("back");
    }
    return true;
  });
}

/** The website's handleKycSubmit checks, returning translation keys. */
export function validateIdentity(form: KycForm): IdErrors {
  const e: IdErrors = {};
  if (!form.first_name.trim()) e.first_name = "appKycErrFirst";
  else if (!isPersonName(form.first_name)) e.first_name = "appNameLettersOnly";
  if (form.middle_name.trim() && !isPersonName(form.middle_name)) e.middle_name = "appNameLettersOnly";
  if (!form.last_name.trim()) e.last_name = "appKycErrLast";
  else if (!isPersonName(form.last_name)) e.last_name = "appNameLettersOnly";
  if (!form.date_of_birth) e.date_of_birth = "appKycErrDob";
  if (!form.country_of_residence) e.country_of_residence = "appKycErrCountry";
  if (!hasAnyGovernmentId(form)) e.gov_id = "appKycErrGovId";
  if (form.country_of_residence === "US" && !form.ssn.trim()) e.ssn = "appKycErrSsn";
  if (!form.city_of_residence?.trim()) e.city_of_residence = "appKycErrCity";
  if (!form.state_of_residence?.trim()) e.state_of_residence = "appKycErrState";
  if (!form.source_of_funds) e.source_of_funds = "appKycErrSource";
  if (!form.occupation?.trim()) e.occupation = "appKycErrOccupation";
  if (!form.expected_monthly_volume) e.expected_monthly_volume = "appKycErrVolume";
  if (!form.purpose_of_relationship?.trim()) e.purpose_of_relationship = "appKycErrPurpose";
  return e;
}

/** FormData needs a native file object on phones and a Blob in a browser. */
async function toUploadFile(f: PickedFile): Promise<any> {
  if (Platform.OS !== "web") return { uri: f.uri, name: f.name, type: f.type };
  if (f.file) return f.file;
  const blob = await (await fetch(f.uri)).blob();
  return typeof File !== "undefined" ? new File([blob], f.name, { type: f.type || blob.type }) : blob;
}

export function KycProvider({ children }: { children: ReactNode }) {
  const { user, session } = useAuth();
  const customerId = user?.id ?? (user as (typeof user & { customerId?: string }) | null)?.customerId;
  const token = session?.token;
  const [loading, setLoading] = useState(() => Boolean(customerId));
  const [progress, setProgress] = useState<any>(null);
  const [complianceStatus, setComplianceStatus] = useState("");
  const [documents, setDocuments] = useState<KycDoc[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [submission, setSubmission] = useState<Submission>(null);
  const [precheck, setPrecheck] = useState<Precheck>(null);
  const [kycForm, setKycForm] = useState<KycForm>(() => ({
    ...defaultKycForm,
    first_name: user?.firstName || "",
    last_name: user?.lastName || "",
    phone_number: user?.phone || (user as (typeof user & { phoneNumber?: string }) | null)?.phoneNumber || "",
  }));
  const [addressForm, setAddressForm] = useState<AddressForm>(defaultAddressForm);

  const hydrateKyc = useCallback((...sources: unknown[]) => {
    const v = normalizeFormValues(defaultKycForm, kycFormAliases, sources, [
      "data",
      "identity",
      "kyc",
      "kyc_data",
      "admin_review",
      "customer",
    ]);
    if (Object.keys(v).length) setKycForm((c) => ({ ...c, ...v }));
  }, []);
  const hydrateAddress = useCallback((...sources: unknown[]) => {
    const v = normalizeFormValues(defaultAddressForm, addressFormAliases, sources, [
      "data",
      "address",
      "primary_address",
      "primaryAddress",
      "addresses",
    ]);
    if (Object.keys(v).length) setAddressForm((c) => ({ ...c, ...v }));
  }, []);
  const hydrateDocs = useCallback((...sources: unknown[]) => {
    for (const s of sources) {
      const d = extractDocuments(s);
      if (d !== null) return setDocuments(d as KycDoc[]);
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!customerId) return;
    try {
      const snap = await apiClient.onboarding.getSnapshot(customerId, token);
      const s = snap.success ? (snap.data as any) : null;
      if (s) {
        if (s.progress) setProgress(s.progress);
        setComplianceStatus(String(s.compliance_status || "").toLowerCase());
        if (s.kyc_submitted_at) setSubmission({ submitted_at: s.kyc_submitted_at, reference: "", already_submitted: true });
        hydrateDocs(s.documents);
        if (s.identity) hydrateKyc(s.identity);
        if (s.address) hydrateAddress(s.address);
        return;
      }
      const [p, st, docs, sub, idn, addr] = await Promise.all([
        apiClient.onboarding.getProgress(customerId, token),
        apiClient.onboarding.getStatus(customerId, token),
        apiClient.onboarding.getDocuments(customerId, token),
        apiClient.onboarding.getSubmission(customerId, token),
        apiClient.onboarding.getIdentity(customerId, token),
        apiClient.onboarding.getAddress(customerId, token),
      ]);
      const pd = p.success ? (p.data as any) : null;
      const sd = st.success ? (st.data as any) : null;
      const subd = sub.success ? (sub.data as any) : null;
      if (pd?.progress) setProgress(pd.progress);
      if (sd) setComplianceStatus(String(sd.kyc_status || sd.account_status || "").toLowerCase());
      hydrateDocs(docs.success ? docs.data : null, subd);
      if (idn.success && idn.data) hydrateKyc(idn.data, subd?.kyc, subd);
      else hydrateKyc(subd?.kyc, subd, sd, pd);
      if (addr.success && addr.data) hydrateAddress(addr.data, subd?.address, subd);
      else hydrateAddress(subd?.address, subd, sd, pd);
    } finally {
      setLoading(false);
    }
  }, [customerId, token, hydrateAddress, hydrateDocs, hydrateKyc]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const docsDone = !!progress?.all_documents_uploaded || governmentIdComplete(documents);
  const done = useMemo(
    () => ({
      email: !!progress?.email_verified,
      identity: !!progress?.kyc_submitted,
      address: !!progress?.address_added,
      documents: docsDone,
    }),
    [progress, docsDone]
  );
  const approved = complianceStatus === "active" || complianceStatus === "approved" || user?.kycStatus === "approved";
  const nextStep = !done.email
    ? "email"
    : !done.identity
      ? "identity"
      : !done.address
        ? "address"
        : !done.documents
          ? "documents"
          : "review";
  const mark = (k: string, v: any = true) => setProgress((c: any) => ({ ...(c ?? {}), [k]: v }));

  const value: Ctx = {
    loading,
    customerId,
    kycForm,
    setKycForm,
    addressForm,
    setAddressForm,
    documents,
    thumbs,
    done,
    submission,
    precheck,
    approved,
    nextStep,
    refresh,

    async sendEmailCode() {
      if (!user?.email) return { ok: false };
      const r = await apiClient.onboarding.verifyEmail(user.email);
      if (!r.success) return { ok: false, message: r.error?.message };
      const msg = String((r.data as any)?.message || "");
      if (msg.toLowerCase().includes("already verified")) {
        mark("email_verified");
        return { ok: true, already: true };
      }
      return { ok: true, message: msg, devCode: (r.data as any)?.otp };
    },

    async confirmEmailCode(code) {
      if (!user?.email) return { ok: false };
      const r = await apiClient.onboarding.verifyEmailOtp(user.email, code.trim());
      if (!r.success) return { ok: false, message: r.error?.message };
      mark("email_verified");
      refresh();
      return { ok: true };
    },

    async saveIdentity() {
      if (!customerId) return { ok: false };
      const errors = validateIdentity(kycForm);
      if (Object.keys(errors).length) return { ok: false, errors };
      const fn = done.identity ? apiClient.onboarding.updateKyc : apiClient.onboarding.submitKyc;
      const r = await fn(customerId, token, buildKycPayload({ ...kycForm, source_platform: KYC_SOURCE_PLATFORM } as KycForm));
      if (!r.success) return { ok: false, message: r.error?.message };
      mark("kyc_submitted");
      // The address step starts from where the person said they live.
      setAddressForm((a) => ({
        ...a,
        city: a.city || kycForm.city_of_residence,
        state: a.state || kycForm.state_of_residence,
        country: a.line1 ? a.country : kycForm.country_of_residence || a.country,
      }));
      refresh();
      return { ok: true };
    },

    async saveAddress() {
      if (!customerId) return { ok: false };
      const fn = done.address ? apiClient.onboarding.updateAddress : apiClient.onboarding.addAddress;
      const r = await fn(customerId, token, buildAddressPayload(addressForm));
      if (!r.success) return { ok: false, message: r.error?.message };
      mark("address_added");
      refresh();
      return { ok: true };
    },

    async uploadDocument(type, side, picked) {
      if (!customerId) return { ok: false };
      if (picked.size && picked.size > MAX_FILE_BYTES) return { ok: false, message: "appKycFileTooBig" };
      const existing = sidesByType(documents).get(type);
      if (side !== "none" && existing?.has(side)) return { ok: false, message: "appKycSideExists" };
      const file = await toUploadFile(picked);
      const r = await apiClient.onboarding.uploadDocument(customerId, token, {
        documentType: type,
        documentSide: side,
        description: "",
        file,
      });
      if (!r.success) return { ok: false, message: r.error?.message };
      const id = String((r.data as any)?.document_id ?? (r.data as any)?.id ?? `local_${type}_${side}`);
      setThumbs((t) => ({ ...t, [id]: picked.uri, [`${type}:${side}`]: picked.uri }));
      setDocuments((d) => [
        ...d.filter((x) => x.document_id !== id),
        { document_id: id, document_type: type, document_side: side, file_name: picked.name },
      ]);
      refresh();
      return { ok: true };
    },

    async deleteDocument(id) {
      if (!customerId) return { ok: false };
      const r = await apiClient.onboarding.deleteDocument(customerId, token, id);
      if (!r.success) return { ok: false, message: r.error?.message };
      setDocuments((d) => d.filter((x) => x.document_id !== id));
      return { ok: true };
    },

    async runPrecheck() {
      if (!customerId) return;
      setPrecheck(null);
      const r = await apiClient.onboarding.precheckKyc(customerId, token);
      if (!r.success) return setPrecheck({ ok: false, errors: [r.error?.message || "Pre-check failed"] });
      const d: any = r.data ?? { ok: false, errors: ["Pre-check returned no data"] };
      setPrecheck({ ok: !!d.ok, errors: Array.isArray(d.errors) ? d.errors : [] });
    },

    async submitForReview() {
      if (!customerId) return { ok: false };
      const r = await apiClient.onboarding.submitKycForReview(customerId, token);
      if (!r.success) {
        const err: any = (r as any).error;
        const errors: string[] = Array.isArray(err?.errors) && err.errors.length ? err.errors : [err?.message || "Submission failed"];
        setPrecheck({ ok: false, errors });
        return { ok: false };
      }
      const d: any = r.data;
      setSubmission({ submitted_at: d.submitted_at, reference: d.reference, already_submitted: d.already_submitted });
      mark("kyc_submitted");
      return { ok: true };
    },
  };

  return <KycContext.Provider value={value}>{children}</KycContext.Provider>;
}

export function useKyc() {
  const ctx = useContext(KycContext);
  if (!ctx) throw new Error("useKyc must be used inside KycProvider");
  return ctx;
}
