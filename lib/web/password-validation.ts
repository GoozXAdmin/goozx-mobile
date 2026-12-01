const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 64;

export type PasswordRequirementState = {
  minLength: boolean;
  uppercase: boolean;
  lowercase: boolean;
  number: boolean;
  special: boolean;
};

export function getPasswordRequirementState(password: string): PasswordRequirementState {
  const value = password.trim();

  return {
    minLength: value.length >= MIN_PASSWORD_LENGTH,
    uppercase: /[A-Z]/.test(value),
    lowercase: /[a-z]/.test(value),
    number: /\d/.test(value),
    special: /[!@#$%^&*]/.test(value),
  };
}

export function getPasswordStrengthLevel(password: string) {
  if (!password.trim()) return 0;

  const requirements = getPasswordRequirementState(password);

  // Minimum length is a hard prerequisite — a short password is always Weak
  // regardless of how many other rules it satisfies (DEF-REG-009).
  if (!requirements.minLength) return 1;

  const metCount = Object.values(requirements).filter(Boolean).length;

  if (metCount <= 2) return 1;
  if (metCount === 3) return 2;
  if (metCount === 4) return 3;
  return 4;
}

export function getPasswordStrengthLabel(password: string) {
  const level = getPasswordStrengthLevel(password);

  if (level <= 1) return "Weak";
  if (level === 2) return "Fair";
  if (level === 3) return "Good";
  return "Strong";
}

export function meetsAllPasswordRequirements(password: string) {
  return Object.values(getPasswordRequirementState(password)).every(Boolean);
}

export function validatePassword(password: string): string | null {
  const value = password.trim();
  const requirements = getPasswordRequirementState(value);

  if (!requirements.minLength) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }

  if (value.length > MAX_PASSWORD_LENGTH) {
    return `Password must be no more than ${MAX_PASSWORD_LENGTH} characters long.`;
  }

  if (
    !requirements.uppercase ||
    !requirements.lowercase ||
    !requirements.number ||
    !requirements.special
  ) {
    return "Password must include uppercase, lowercase, number, and special character.";
  }

  return null;
}

export const passwordRulesText = `Use 8-64 characters with uppercase, lowercase, number, and special character.`;
export const passwordMaxLength = MAX_PASSWORD_LENGTH;
