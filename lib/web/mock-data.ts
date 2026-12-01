// ─── Core Enums & Types ──────────────────────────────────────────────────────

export type TransferPurpose =
  | "family_support"
  | "education"
  | "medical"
  | "business"
  | "rent"
  | "savings"
  | "gifts"
  | "other";

export const TRANSFER_PURPOSE_LABELS: Record<TransferPurpose, string> = {
  family_support: "Family Support",
  education: "Education / School Fees",
  medical: "Medical / Healthcare",
  business: "Business Payment",
  rent: "Rent / Housing",
  savings: "Personal Savings",
  gifts: "Gift",
  other: "Other",
};

export type SourceOfFunds =
  | "salary"
  | "business_income"
  | "savings"
  | "loan"
  | "investment"
  | "gift"
  | "other";

export const SOURCE_OF_FUNDS_LABELS: Record<SourceOfFunds, string> = {
  salary: "Salary / Employment",
  business_income: "Business Income",
  savings: "Personal Savings",
  loan: "Loan",
  investment: "Investment Returns",
  gift: "Gift",
  other: "Other",
};

export type PaymentMethod = "mastercard" | "visa" | "wallet_balance";

export type PaymentStatus =
  | "pending"
  | "processing"
  | "authorized"
  | "completed"
  | "declined"
  | "failed";

// ─── Ethiopian Banks ──────────────────────────────────────────────────────────

export interface EthiopianBank {
  code: string;
  name: string;
  shortName: string;
  swiftCode: string;
  mastercardEnabled: boolean;
  logo: string;
  settlementTime: string; // e.g. "Within 10 minutes"
  exchangeRate?: number;  // bank-specific USD→ETB rate
  giftPercentage?: number; // e.g. 12.00
  type: "bank" | "mobile_wallet";
}

export const ETHIOPIAN_BANKS: EthiopianBank[] = [
  {
    code: "cbe",
    name: "Commercial Bank of Ethiopia",
    shortName: "CBE",
    swiftCode: "CBETETAA",
    mastercardEnabled: true,
    logo: "/banks/cbe.png",
    settlementTime: "Within 10 minutes",
    exchangeRate: 150.01,
    giftPercentage: 12.00,
    type: "bank",
  },
  {
    code: "dashen",
    name: "Dashen Bank",
    shortName: "Dashen",
    swiftCode: "DSHNETAA",
    mastercardEnabled: true,
    logo: "/banks/dashen.png",
    settlementTime: "Within 15 minutes",
    exchangeRate: 149.95,
    giftPercentage: 15.00,
    type: "bank",
  },
  {
    code: "awash",
    name: "Awash Bank",
    shortName: "Awash",
    swiftCode: "AWINETAA",
    mastercardEnabled: true,
    logo: "/banks/awash.png",
    settlementTime: "Within 15 minutes",
    exchangeRate: 108.09,
    giftPercentage: 17.00,
    type: "bank",
  },
  {
    code: "berhan",
    name: "Berhan Bank",
    shortName: "Berhan",
    swiftCode: "BERHETAA",
    mastercardEnabled: true,
    logo: "/banks/berhan.svg",
    settlementTime: "Within 18 minutes",
    exchangeRate: 57.0,
    giftPercentage: 12.0,
    type: "bank",
  },
  {
    code: "boa",
    name: "Bank of Abyssinia",
    shortName: "BoA",
    swiftCode: "ABYSETAA",
    mastercardEnabled: true,
    logo: "/banks/boa.png",
    settlementTime: "Within 20 minutes",
    exchangeRate: 56.95,
    type: "bank",
  },
  {
    code: "nib",
    name: "Nib International Bank",
    shortName: "NIB",
    swiftCode: "NIBIETAA",
    mastercardEnabled: true,
    logo: "/banks/nib.png",
    settlementTime: "Within 20 minutes",
    exchangeRate: 56.90,
    type: "bank",
  },
  {
    code: "wegagen",
    name: "Wegagen Bank",
    shortName: "Wegagen",
    swiftCode: "WEGAETAA",
    mastercardEnabled: false,
    logo: "/banks/wegagen.png",
    settlementTime: "Within 30 minutes",
    exchangeRate: 56.80,
    type: "bank",
  },
  {
    code: "united",
    name: "United Bank",
    shortName: "United",
    swiftCode: "UNTDETAA",
    mastercardEnabled: false,
    logo: "/banks/united.png",
    settlementTime: "Within 30 minutes",
    exchangeRate: 56.75,
    type: "bank",
  },
  {
    code: "oromia",
    name: "Cooperative Bank of Oromia",
    shortName: "Oromia",
    swiftCode: "COOPETAA",
    mastercardEnabled: true,
    logo: "/banks/oromia.png",
    settlementTime: "Within 20 minutes",
    exchangeRate: 56.85,
    type: "bank",
  },
  {
    code: "lion",
    name: "Lion International Bank",
    shortName: "Lion",
    swiftCode: "LIOIETAA",
    mastercardEnabled: false,
    logo: "/banks/lion.png",
    settlementTime: "Within 30 minutes",
    exchangeRate: 56.70,
    type: "bank",
  },
  {
    code: "zemen",
    name: "Zemen Bank",
    shortName: "Zemen",
    swiftCode: "ZEMEETH1",
    mastercardEnabled: true,
    logo: "/banks/zemen.png",
    settlementTime: "Within 15 minutes",
    exchangeRate: 130.24,
    giftPercentage: 10.00,
    type: "bank",
  },
];

export const ETHIOPIAN_WALLETS = [
  { code: "telebirr", name: "TeleBirr", mastercardEnabled: true, type: "mobile_wallet" },
  { code: "cbebirr", name: "CBE Birr", mastercardEnabled: true, type: "mobile_wallet" },
  { code: "mpesa", name: "M-Pesa Ethiopia", mastercardEnabled: false, type: "mobile_wallet" },
  { code: "amole", name: "Amole", mastercardEnabled: true, type: "mobile_wallet" },
  { code: "hellocash", name: "HelloCash", mastercardEnabled: false, type: "mobile_wallet" },
];

// ─── Account Lookup ───────────────────────────────────────────────────────────

export interface AccountLookupResult {
  success: boolean;
  accountNumber: string;
  bankCode: string;
  bankName: string;
  accountHolderName: string;
  accountHolderPhone?: string;
  verified: boolean;
  declineReason?: string; // present when success=false
}

export const MOCK_RECEIVER_BANK_ACCOUNTS = [
  {
    accountNumber: "1000123456",
    bankCode: "cbe",
    accountHolderName: "Abebe Bekele",
    accountHolderPhone: "+251911234567",
  },
  {
    accountNumber: "1000011111111",
    bankCode: "cbe",
    accountHolderName: "Abebe Bekele",
    accountHolderPhone: "+251911111111",
  },
  {
    accountNumber: "1000022222222",
    bankCode: "cbe",
    accountHolderName: "Tigist Alemu",
    accountHolderPhone: "+251911222222",
  },
  {
    accountNumber: "1000033333333",
    bankCode: "cbe",
    accountHolderName: "Dawit Tesfaye",
    accountHolderPhone: "+251911333333",
  },
  {
    accountNumber: "2000123456",
    bankCode: "dashen",
    accountHolderName: "Mekdes Alemu",
    accountHolderPhone: "+251922345678",
  },
  {
    accountNumber: "3000123456",
    bankCode: "awash",
    accountHolderName: "Dawit Tesfaye",
    accountHolderPhone: "+251933456789",
  },
  {
    accountNumber: "3000011111111",
    bankCode: "awash",
    accountHolderName: "Mekdes Alemu",
    accountHolderPhone: "+251933111111",
  },
  {
    accountNumber: "3000022222222",
    bankCode: "awash",
    accountHolderName: "Elias Tadesse",
    accountHolderPhone: "+251933222222",
  },
  {
    accountNumber: "3000033333333",
    bankCode: "awash",
    accountHolderName: "Rahel Assefa",
    accountHolderPhone: "+251933333333",
  },
  {
    accountNumber: "4000123456",
    bankCode: "boa",
    accountHolderName: "Sara Getachew",
    accountHolderPhone: "+251944567890",
  },
  {
    accountNumber: "2000011111111",
    bankCode: "boa",
    accountHolderName: "Sara Getachew",
    accountHolderPhone: "+251922111111",
  },
  {
    accountNumber: "2000022222222",
    bankCode: "boa",
    accountHolderName: "Yonas Dereje",
    accountHolderPhone: "+251922222222",
  },
  {
    accountNumber: "2000033333333",
    bankCode: "boa",
    accountHolderName: "Hana Kebede",
    accountHolderPhone: "+251922333333",
  },
  {
    accountNumber: "5000123456",
    bankCode: "zemen",
    accountHolderName: "Yonas Dereje",
    accountHolderPhone: "+251955678901",
  },
  {
    accountNumber: "9111234567",
    bankCode: "telebirr",
    accountHolderName: "Hana Kebede",
    accountHolderPhone: "+251911123456",
  },
];

// ─── Payment Gateway ──────────────────────────────────────────────────────────

export interface PaymentGatewaySession {
  sessionId: string;
  transactionId: string;
  amount: number;
  currency: string;
  mastercardRedirectUrl: string;
  expiresAt: string;
  status: PaymentStatus;
}

export interface PaymentGatewayResult {
  sessionId: string;
  transactionId: string;
  mastercardRef?: string;
  status: PaymentStatus;
  declineReason?: string;
  declineCode?: string;
  processedAt: string;
}

// ─── Core Interfaces ─────────────────────────────────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  nationality: string;
  dateOfBirth: string;
  kycStatus: "pending" | "approved" | "rejected";
  avatar?: string;
}

export interface Recipient {
  id: string;
  name: string;
  phone: string;
  email?: string;
  accountNumber: string;
  accountType: "bank" | "mobile_wallet";
  bankCode?: string;
  bankName?: string;
  country: string;
  countryCode: string;
  isFavorite: boolean;
  verified?: boolean;
  verifiedAt?: string;
  avatar?: string;
}

export interface Transaction {
  id: string;
  type: "sent" | "received" | "request";
  recipientId?: string;
  recipientName: string;
  recipientBank?: string;
  recipientBankCode?: string;
  recipientAccountNumber?: string;
  amount: number;
  currency: "USD" | "EUR" | "GBP" | "SAR" | "AED" | "ETB";
  amountETB?: number;            // recipient receives in ETB
  exchangeRate?: number;
  status: "completed" | "pending" | "failed" | "processing" | "declined";
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  mastercardRef?: string;        // Mastercard authorization reference
  mastercardSessionId?: string;
  declineReason?: string;
  declineCode?: string;
  purpose?: TransferPurpose;
  sourceOfFunds?: SourceOfFunds;
  transferNote?: string;         // free-text reason/note (was "message")
  message?: string;              // kept for backward compat
  date: string;
  fee?: number;
  referenceNumber?: string;
}

// Mock current user
export const mockUser: User = {
  id: "1",
  name: "Abebe Kebede",
  email: "abebe.kebede@example.com",
  phone: "+1-555-0123",
  country: "United States",
  nationality: "Ethiopian",
  dateOfBirth: "1985-03-15",
  kycStatus: "approved",
  avatar: "/ethiopian-man-avatar.jpg",
};

// Mock recipients
export const mockRecipients: Recipient[] = [
  {
    id: "1",
    name: "Tigist Alemu",
    phone: "+251-911-234567",
    accountNumber: "1000123456789",
    accountType: "bank",
    country: "Ethiopia",
    countryCode: "ET",
    isFavorite: true,
    avatar: "/ethiopian-woman-avatar.jpg",
  },
  {
    id: "2",
    name: "Dawit Tesfaye",
    phone: "+251-922-345678",
    accountNumber: "0911234567",
    accountType: "mobile_wallet",
    country: "Ethiopia",
    countryCode: "ET",
    isFavorite: true,
    avatar: "/ethiopian-man-avatar-2.jpg",
  },
];

// Mock transactions
export const mockTransactions: Transaction[] = [
  {
    id: "1",
    type: "sent",
    recipientId: "1",
    recipientName: "Tigist Alemu",
    amount: 20,
    currency: "USD",
    status: "completed",
    date: "2025-01-05T14:30:00Z",
    fee: 2.99,
    exchangeRate: 56.8,
    message: "For groceries",
    referenceNumber: "ZMN-2025-001234",
  },
];

// Wallet balances
export const mockWalletBalances = {
  usd: 50.0,
  eur: 850.75,
  gbp: 620.3,
  sar: 2100.0,
  aed: 1500.5,
  etb: 200000.0,
};
