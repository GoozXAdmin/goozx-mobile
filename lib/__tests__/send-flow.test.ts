import {
  FALLBACK_USD_TO_ETB,
  abaChecksum,
  fallbackBreakdown,
  friendlyError,
  getSelectedBank,
  loadReview,
  reviewTotals,
  selectBank,
  toSafeNumber,
  validateCard,
  type Bank,
  type Breakdown,
  type ReviewData,
} from "../send-flow";

const bank: Bank = {
  code: "CBOET",
  name: "Commercial Bank of Ethiopia",
  settlementTime: "Instant",
  exchangeRate: 150,
  type: "bank",
};

describe("toSafeNumber", () => {
  it("passes through finite numbers and numeric strings", () => {
    expect(toSafeNumber(42)).toBe(42);
    expect(toSafeNumber("3.5")).toBe(3.5);
  });
  it("falls back on NaN/Infinity/garbage", () => {
    expect(toSafeNumber("abc", 7)).toBe(7);
    expect(toSafeNumber(NaN, 7)).toBe(7);
    expect(toSafeNumber(Infinity, 7)).toBe(7);
    expect(toSafeNumber(undefined, 7)).toBe(7);
  });
});

describe("fallbackBreakdown", () => {
  it("converts with the bank rate and defaults the settlement time", () => {
    const b = fallbackBreakdown(bank, 100);
    expect(b.convertedAmount).toBe(15000);
    expect(b.exchangeRate).toBe(150);
    expect(b.settlementTime).toBe("Instant");
    expect(b.totalReceivable).toBe(15000);
  });

  it("falls back to FALLBACK_USD_TO_ETB when the bank has no rate", () => {
    const b = fallbackBreakdown({ ...bank, exchangeRate: undefined }, 10);
    expect(b.exchangeRate).toBe(FALLBACK_USD_TO_ETB);
    expect(b.convertedAmount).toBeCloseTo(10 * FALLBACK_USD_TO_ETB, 2);
  });

  it("uses the $2.99 flat fee at/below $100 and 1% above", () => {
    expect(fallbackBreakdown(bank, 100).fee).toBe(2.99);
    expect(fallbackBreakdown(bank, 100.01).fee).toBeCloseTo(1.0001, 2);
    expect(fallbackBreakdown(bank, 500).fee).toBe(5);
  });

  it("never produces a negative or NaN amount", () => {
    const b = fallbackBreakdown(bank, -50);
    expect(b.amount).toBe(0);
    expect(b.convertedAmount).toBe(0);
    expect(Number.isNaN(b.total)).toBe(false);
  });
});

describe("abaChecksum", () => {
  it("accepts real routing numbers", () => {
    expect(abaChecksum("021000021")).toBe(true); // Chase
    expect(abaChecksum("011401533")).toBe(true); // Wells Fargo
  });
  it("rejects wrong lengths and bad checksums", () => {
    expect(abaChecksum("02100002")).toBe(false);
    expect(abaChecksum("021000022")).toBe(false);
    expect(abaChecksum("123456789")).toBe(false);
  });
});

describe("validateCard", () => {
  const valid = {
    name: "Abebe Kebede",
    number: "4111 1111 1111 1111",
    expiry: "12/30",
    cvv: "123",
    country: "USA",
  };

  it("accepts a valid card", () => {
    expect(validateCard(valid)).toEqual({});
  });

  it("rejects a bad/expired expiry", () => {
    expect(validateCard({ ...valid, expiry: "13/30" }).expiry).toBe("paymentErrorExpiryInvalid");
    expect(validateCard({ ...valid, expiry: "1/30" }).expiry).toBe("Enter expiry in MM/YY format.");
    expect(validateCard({ ...valid, expiry: "01/20" }).expiry).toBe("paymentErrorCardExpired");
  });

  it("rejects bad names, numbers and CVVs", () => {
    expect(validateCard({ ...valid, name: "Abebe123" }).name).toBe("paymentErrorCardholderInvalid");
    expect(validateCard({ ...valid, name: "" }).name).toBe("paymentErrorCardholderRequired");
    expect(validateCard({ ...valid, number: "abcd" }).number).toBe("paymentErrorCardNumberRequired");
    expect(validateCard({ ...valid, cvv: "12" }).cvv).toBe("paymentErrorCvvLength");
    expect(validateCard({ ...valid, country: "" }).country).toBe("paymentErrorCountryRequired");
  });
});

describe("friendlyError", () => {
  it("masks technical failures with a generic message", () => {
    expect(friendlyError("request timed out")).toContain("couldn't reach airX");
    expect(friendlyError("Failed to connect")).toContain("couldn't reach airX");
    expect(friendlyError("backend unavailable")).toContain("couldn't reach airX");
    expect(friendlyError(undefined)).toContain("couldn't reach airX");
  });
  it("passes through user-meaningful messages", () => {
    expect(friendlyError("Card declined")).toBe("Card declined");
  });
});

describe("bank selection persistence", () => {
  beforeEach(() => sessionStorage.clear());

  it("round-trips the selected bank", () => {
    selectBank(bank);
    expect(getSelectedBank()).toEqual(bank);
  });

  it("loadReview returns null when the flow state is incomplete", () => {
    expect(loadReview()).toBeNull();
  });

  it("loadReview reads the saved step state", () => {
    sessionStorage.setItem("remittance_send_amount", "250");
    sessionStorage.setItem("remittance_send_recipient", JSON.stringify({ name: "Kebede" }));
    sessionStorage.setItem("remittance_send_bank_data", JSON.stringify({ type: "account", mastercardEnabled: false }));
    const review = loadReview();
    expect(review?.amount).toBe(250);
    expect(review?.purpose).toBe("Family Support");
    // Cards disabled on the destination -> falls back to ACH
    expect(review?.paymentMethod).toBe("ach");
  });
});

describe("reviewTotals", () => {
  const breakdown: Breakdown = {
    amount: 100,
    fee: 3,
    total: 103,
    exchangeRate: 150,
    convertedAmount: 15000,
    giftAmount: 0,
    giftPercentage: 0,
    totalReceivable: 15150,
  };
  const review: ReviewData = {
    amount: 100,
    recipient: {} as any,
    bankData: {} as any,
    exchangeRate: 150,
    breakdown,
    paymentMethod: "ach",
    purpose: "Family Support",
  };

  it("totals amount + method fee and prefers the server's receivable", () => {
    const t = reviewTotals(review, "ach");
    expect(t.fee).toBe(0.99);
    expect(t.total).toBeCloseTo(100.99, 2);
    expect(t.receiveTotal).toBe(15150); // from breakdown, not local math
  });

  it("falls back to local conversion when breakdown receivable is missing", () => {
    const t = reviewTotals({ ...review, breakdown: null }, "visa");
    expect(t.fee).toBeCloseTo(1.99 + 100 * 0.025, 2);
    expect(t.receiveTotal).toBe(15000);
  });
});
