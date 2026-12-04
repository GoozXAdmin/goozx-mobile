export const PHONE_LENGTHS = [10, 12, 13] as const;
export const ACCOUNT_NUMBER_MIN_LENGTH = 4;
export const ACCOUNT_NUMBER_MAX_LENGTH = 13;

type RecipientIdentifierType = "phone" | "account";

export type RecipientValidationResult = {
  isValid: boolean;
  sanitizedValue: string;
  type: RecipientIdentifierType;
  errorKey?: string;
};

function isPhoneLength(value: string) {
  return PHONE_LENGTHS.includes(value.length as (typeof PHONE_LENGTHS)[number]);
}

function isAccountLength(value: string) {
  return (
    value.length >= ACCOUNT_NUMBER_MIN_LENGTH &&
    value.length <= ACCOUNT_NUMBER_MAX_LENGTH
  );
}

export function getRecipientIdentifierType(accountType?: string) {
  return accountType === "mobile_wallet" ? "phone" : "account";
}

export function sanitizeRecipientIdentifier(value: string) {
  return value.replace(/\D/g, "");
}

export function validateRecipientIdentifier(
  value: string,
  accountType?: string
): RecipientValidationResult {
  const sanitizedValue = sanitizeRecipientIdentifier(value);
  const type = getRecipientIdentifierType(accountType);

  if (!sanitizedValue) {
    return {
      isValid: false,
      sanitizedValue,
      type,
      errorKey: "recipientPleaseEnterAccount",
    };
  }

  if (sanitizedValue !== value.trim()) {
    return {
      isValid: false,
      sanitizedValue,
      type,
      errorKey: type === "phone" ? "recipientPhoneDigitsOnly" : "recipientAccountDigitsOnly",
    };
  }

  if (type === "phone") {
    if (!isPhoneLength(sanitizedValue)) {
      return {
        isValid: false,
        sanitizedValue,
        type,
        errorKey: "recipientPhoneLengthInvalid",
      };
    }
  } else if (!isAccountLength(sanitizedValue)) {
    return {
      isValid: false,
      sanitizedValue,
      type,
      errorKey: "recipientAccountLengthInvalid",
    };
  }

  return {
    isValid: true,
    sanitizedValue,
    type,
  };
}
