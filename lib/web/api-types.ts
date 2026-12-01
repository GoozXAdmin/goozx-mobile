export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

// Authentication Types
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  phone: string;
  password: string;
  fullName: string;
}

export interface OTPRequest {
  email: string;
  code: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  phone?: string;
  customerType?: "individual" | "business" | "agent" | "merchant";
  firstName?: string;
  lastName?: string;
  businessName?: string;
  country?: string;
  nationality?: string;
  dateOfBirth?: string;
  kycStatus: "not_submitted" | "pending" | "approved" | "rejected" | "info_requested" | "sent_back";
  kycLevel?: string;
  avatar?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
  refreshToken: string;
  expiresIn: number;
}

// Transaction Types
export interface CreateTransactionRequest {
  recipientId: string;
  amount: number;
  currency: "USD" | "ETB";
  message?: string;
  purpose?: string;
}

export interface TransactionResponse {
  id: string;
  status: "INITIATED" | "VALIDATED" | "RISK_EVALUATED" | "STEP_UP_REQUIRED" | "AUTHORIZED" | "EXECUTING" | "EXECUTED" | "FAILED" | "BLOCKED" | "PENDING_REVIEW" | "CANCELLED" | "PENDING_RECOVERY" | "REFUNDED" | "PARTIALLY_REFUNDED";
  amount: number;
  currency: string;
  fee: number;
  exchangeRate: number;
  recipientName: string;
  referenceNumber: string;
  createdAt: string;
  estimatedDelivery?: string;
}

// Money Request Types
export interface CreateMoneyRequestRequest {
  recipientEmail: string;
  amount: number;
  purpose: string;
  description?: string;
  dueDate: string;
}

export interface MoneyRequestResponse {
  id: string;
  status: "pending" | "completed" | "cancelled" | "expired";
  amount: number;
  purpose: string;
  fromName: string;
  toEmail: string;
  dueDate: string;
  createdAt: string;
}

// KYC Types
export interface KYCSubmissionRequest {
  documentType: "passport" | "drivers_license" | "national_id";
  documentNumber: string;
  documentFrontImage: string; // base64 or URL
  documentBackImage?: string;
  selfieImage: string;
  dateOfBirth: string;
  nationality: string;
  address: string;
}

export interface KycReviewStatusData {
  kycStatus: string;
  customerStatus: string;
  review_status: string | null;
  rejection_reason: string | null;
  correction_reason: string | null;
  requested_documents: string[];
  reviewed_at: string | null;
  info_requested_at: string | null;
  last_action: string | null;
}

export interface KYCStatusResponse {
  status: "pending" | "in_review" | "approved" | "rejected";
  submittedAt?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  documents: {
    type: string;
    status: string;
    uploadedAt: string;
  }[];
}

// Wallet Types
export interface WalletBalanceResponse {
  usd: number;
  etb: number;
  lastUpdated: string;
}

export interface TopUpRequest {
  amount: number;
  currency: "USD";
  paymentMethod: "card" | "bank_transfer" | "paypal";
  paymentDetails?: unknown;
}

// FX Rate Types
export interface FXRateResponse {
  from: string;
  to: string;
  rate: number;
  inverseRate: number;
  lastUpdated: string;
  validUntil: string;
}

// Recipient Types
export interface CreateRecipientRequest {
  name: string;
  phone: string;
  email?: string;
  accountNumber: string;
  accountType: "bank" | "mobile_wallet";
  country: string;
  bankName?: string;
}

export interface RecipientResponse {
  id: string;
  name: string;
  phone: string;
  accountNumber: string;
  accountType: string;
  country: string;
  verified: boolean;
  isFavorite: boolean;
}

export interface ForgotPasswordRequest {
  email?: string;
  emailOrPhone: string;
}

export interface ForgotPasswordResponse {
  success: boolean;
  message: string;
  sessionToken?: string;
  devOtp?: string;
  devOtpSentTo?: string;
}

export interface VerifyResetOtpRequest {
  emailOrPhone: string;
  otp: string;
  sessionToken?: string;
}

export interface VerifyResetOtpResponse {
  success: boolean;
  message: string;
  resetSessionToken: string;
}

export interface ResetPasswordRequest {
  token?: string;
  email?: string;
  emailOrPhone: string;
  resetSessionToken: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ResetPasswordResponse {
  success: boolean;
  message: string;
}

export type SignupFieldError = {
  fullName?: string;
  phoneNumber?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export interface SignupValidationState {
  isDirty: boolean;
  errors: SignupFieldError;
  touched: {
    fullName: boolean;
    phoneNumber: boolean;
    email: boolean;
    password: boolean;
    confirmPassword: boolean;
  };
}
