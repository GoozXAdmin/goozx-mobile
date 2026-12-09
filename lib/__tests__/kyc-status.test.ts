import { isApprovedStatus, isCachedApproved, withKycStatus, fetchLiveKyc } from "../kyc-status";

describe("isApprovedStatus", () => {
  it("approves 'approved' and 'active' case-insensitively", () => {
    expect(isApprovedStatus("approved")).toBe(true);
    expect(isApprovedStatus("APPROVED")).toBe(true);
    expect(isApprovedStatus("active")).toBe(true);
  });
  it("rejects everything else", () => {
    for (const s of ["pending", "rejected", "not_submitted", "blocked", "", undefined]) {
      expect(isApprovedStatus(s)).toBe(false);
    }
  });
});

describe("isCachedApproved", () => {
  it("uses kycStatus first", () => {
    expect(isCachedApproved({ kycStatus: "approved" } as any)).toBe(true);
    expect(isCachedApproved({ kycStatus: "pending" } as any)).toBe(false);
  });
  it("falls back to account status 'active'", () => {
    expect(isCachedApproved({ kycStatus: "pending", status: "active" } as any)).toBe(true);
    expect(isCachedApproved(null)).toBe(false);
  });
});

describe("withKycStatus", () => {
  it("returns a copy with the new status", () => {
    const user = { id: "1", kycStatus: "pending" } as any;
    const updated = withKycStatus(user, "approved");
    expect(updated.kycStatus).toBe("approved");
    expect(user.kycStatus).toBe("pending"); // no mutation
  });
});

describe("fetchLiveKyc", () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns null without a token", async () => {
    expect(await fetchLiveKyc()).toBeNull();
  });

  it("reads kycStatus from a wrapped profile response", async () => {
    globalThis.fetch = (async () => ({ json: async () => ({ data: { kycStatus: "approved" } }) }) as any) as typeof fetch;
    expect(await fetchLiveKyc("t")).toEqual({ approved: true, kycStatus: "approved" });
  });

  it("approves via account status when kycStatus is missing", async () => {
    globalThis.fetch = (async () => ({ json: async () => ({ status: "ACTIVE" }) }) as any) as typeof fetch;
    expect(await fetchLiveKyc("t")).toEqual({ approved: true, kycStatus: "" });
  });

  it("returns null when the request fails", async () => {
    globalThis.fetch = (async () => {
      throw new Error("network down");
    }) as typeof fetch;
    expect(await fetchLiveKyc("t")).toBeNull();
  });
});
