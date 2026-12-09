import { getRecipientIdentifierType, sanitizeRecipientIdentifier, validateRecipientIdentifier } from "../web/recipient-validation";

describe("getRecipientIdentifierType", () => {
  it("treats mobile_wallet as phone", () => {
    expect(getRecipientIdentifierType("mobile_wallet")).toBe("phone");
  });
  it("treats banks and undefined as account", () => {
    expect(getRecipientIdentifierType("bank")).toBe("account");
    expect(getRecipientIdentifierType(undefined)).toBe("account");
  });
});

describe("sanitizeRecipientIdentifier", () => {
  it("strips non-digits", () => {
    expect(sanitizeRecipientIdentifier("0911-234-567")).toBe("0911234567");
    expect(sanitizeRecipientIdentifier("+251 91 123 4567")).toBe("251911234567");
  });
});

describe("validateRecipientIdentifier — phone (mobile_wallet)", () => {
  it("accepts valid phone lengths (10/12/13)", () => {
    expect(validateRecipientIdentifier("0911234567", "mobile_wallet").isValid).toBe(true);
    expect(validateRecipientIdentifier("251911234567", "mobile_wallet").isValid).toBe(true);
    expect(validateRecipientIdentifier("2519112345678", "mobile_wallet").isValid).toBe(true);
  });

  it("rejects wrong lengths", () => {
    const res = validateRecipientIdentifier("09112", "mobile_wallet");
    expect(res.isValid).toBe(false);
    expect(res.errorKey).toBe("recipientPhoneLengthInvalid");
  });

  it("rejects non-digit input with a digits-only error", () => {
    const res = validateRecipientIdentifier("09abc34567", "mobile_wallet");
    expect(res.isValid).toBe(false);
    expect(res.errorKey).toBe("recipientPhoneDigitsOnly");
    expect(res.sanitizedValue).toBe("0934567");
  });
});

describe("validateRecipientIdentifier — bank account", () => {
  it("accepts 4–13 digit account numbers", () => {
    expect(validateRecipientIdentifier("1234", "bank").isValid).toBe(true);
    expect(validateRecipientIdentifier("1234567890123", "bank").isValid).toBe(true);
  });

  it("rejects too-short and too-long accounts", () => {
    expect(validateRecipientIdentifier("123", "bank").isValid).toBe(false);
    expect(validateRecipientIdentifier("12345678901234", "bank").isValid).toBe(false);
  });

  it("rejects empty input", () => {
    const res = validateRecipientIdentifier("", "bank");
    expect(res.isValid).toBe(false);
    expect(res.errorKey).toBe("recipientPleaseEnterAccount");
  });
});
