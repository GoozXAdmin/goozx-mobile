import { calcFee, getCheapestFee, getFeeDescription, getFeeLabel } from "../web/payment-fees";

describe("calcFee", () => {
  it("charges flat-only fees correctly", () => {
    expect(calcFee(100, "ach")).toBe(0.99);
    expect(calcFee(0, "ach")).toBe(0.99);
  });

  it("charges percentage-based fees correctly", () => {
    // mastercard/visa: $1.99 + 2.5%
    expect(calcFee(100, "mastercard")).toBe(4.49);
    expect(calcFee(100, "visa")).toBe(4.49);
    // wallet_balance: $0.99 + 1%
    expect(calcFee(100, "wallet_balance")).toBe(1.99);
  });

  it("rounds to cents", () => {
    // 33.33 * 0.025 = 0.83325 -> +1.99 = 2.82325 -> 2.82
    expect(calcFee(33.33, "visa")).toBe(2.82);
  });
});

describe("getCheapestFee", () => {
  it("picks ACH for small amounts", () => {
    const best = getCheapestFee(10);
    expect(best.method).toBe("ach");
    expect(best.fee).toBe(0.99);
  });

  it("picks ACH for large amounts too (wallet beats it never)", () => {
    // ach $0.99 flat vs wallet $0.99+1% vs card $1.99+2.5% — ach always wins
    expect(getCheapestFee(1000).method).toBe("ach");
    expect(getCheapestFee(500).method).toBe("ach");
  });
});

describe("fee labels/descriptions", () => {
  it("returns labels", () => {
    expect(getFeeLabel("ach")).toBe("US Bank (ACH)");
    expect(getFeeLabel("mastercard")).toBe("Mastercard");
  });
  it("describes flat vs percentage fees", () => {
    expect(getFeeDescription("ach")).toBe("$0.99 flat");
    expect(getFeeDescription("visa")).toBe("$1.99 + 2.5%");
  });
});
