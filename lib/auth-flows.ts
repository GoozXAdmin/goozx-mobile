/** Sign-up and password reset checks, ported from the website's auth pages (signup, verify-otp, forgot-password). */
import { validatePassword, meetsAllPasswordRequirements } from "./web/password-validation";

export { signup, verifyOtp, resendOtp, forgotPassword, resetPassword, checkAvailability } from "./web/api/auth";
export { ApiError } from "./web/api/client";
export { getPasswordRequirementState, meetsAllPasswordRequirements } from "./web/password-validation";

const namePattern = /^[A-Za-z\s]+$/;
const ethiopianPhonePattern = /^(09|07)[0-9]{8}$/;
const internationalPhonePattern = /^\+[1-9]\d{9,14}$/;
const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function normalizePhone(value: string) {
  const trimmed = value.trim();
  if (trimmed.startsWith("+")) {
    const digits = trimmed.slice(1).replace(/\D/g, "");
    return digits ? `+${digits}` : "";
  }
  return trimmed.replace(/\D/g, "");
}

export type SignupForm = { fullName: string; phoneNumber: string; email: string; password: string; confirmPassword: string };

export function validateSignup(form: SignupForm): Partial<Record<keyof SignupForm, string>> {
  const e: Partial<Record<keyof SignupForm, string>> = {};
  const name = form.fullName.trim();
  if (name.length < 3) e.fullName = "Full name must be at least 3 characters";
  else if (!namePattern.test(name)) e.fullName = "Full name can only contain letters";
  else if (name.split(/\s+/).length < 2) e.fullName = "Please enter both first and last name";
  const phone = normalizePhone(form.phoneNumber);
  if (!ethiopianPhonePattern.test(phone) && !internationalPhonePattern.test(phone)) {
    e.phoneNumber = "Enter a valid phone number. Use 09/07 for Ethiopian numbers or include a country code like +1 or +251";
  }
  if (!emailPattern.test(form.email.trim())) e.email = "Please enter a valid email address";
  const pw = validatePassword(form.password);
  if (pw) e.password = pw;
  if (!form.confirmPassword.trim() || form.password !== form.confirmPassword) e.confirmPassword = "Passwords do not match";
  return e;
}

export function validateNewPassword(newPassword: string, confirmPassword: string) {
  if (!meetsAllPasswordRequirements(newPassword))
    return { newPassword: "Password must include uppercase, lowercase, number, and special character" };
  if (newPassword !== confirmPassword) return { confirmPassword: "Passwords do not match" };
  return {};
}

export function maskEmailOrPhone(v: string) {
  if (v.includes("@")) {
    const [user, domain] = v.split("@");
    return `${user.slice(0, 2)}${"•".repeat(Math.max(1, user.length - 2))}@${domain}`;
  }
  return v.length > 4 ? `${"•".repeat(v.length - 4)}${v.slice(-4)}` : v;
}

export function errorMessage(e: unknown, fallback = "Something went wrong. Please try again.") {
  if (e && typeof e === "object" && "message" in e && typeof (e as any).message === "string" && (e as any).message)
    return (e as any).message as string;
  return fallback;
}
