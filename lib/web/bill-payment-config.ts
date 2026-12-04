// Copied from the website: src/lib/bill-payment-config.ts. Only the web icon imports were removed;
// the app draws its own icons for each category.

export const APP_BASE_PATH = "/remittance";

export const BILL_CATEGORIES = [
  {
    id: "airtime",
    title: "AirTime Topup",
    subtitle: "Ethio telecom top-up support for family and loved ones",
    accent: "from-[#7c3aed] to-[#ec4899]",
    surface: "bg-[#faf5ff] border-[#ead8ff] text-[#6d28d9]",
  },
  {
    id: "ethiopian-airlines",
    title: "Ethiopian Airlines",
    subtitle: "Ticket, booking, and travel support payments",
    accent: "from-[#16a34a] to-[#84cc16]",
    surface: "bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]",
  },
  {
    id: "fuel",
    title: "Fuel Payment",
    subtitle: "Fuel support for transport, business, or family use",
    accent: "from-[#f97316] to-[#ef4444]",
    surface: "bg-[#fff7ed] border-[#fed7aa] text-[#c2410c]",
  },
  {
    id: "dstv",
    title: "DsTv",
    subtitle: "Subscription renewals and decoder-linked payments",
    accent: "from-[#1d4ed8] to-[#7c3aed]",
    surface: "bg-[#eef2ff] border-[#c7d2fe] text-[#4338ca]",
  },
  {
    id: "us-visa",
    title: "Us Visa Paymnet",
    subtitle: "Visa fee support and embassy payment references",
    accent: "from-[#2563eb] to-[#0ea5e9]",
    surface: "bg-[#eff6ff] border-[#bfdbfe] text-[#1d4ed8]",
  },
  {
    id: "waterbill",
    title: "Waterbill",
    subtitle: "City water account and monthly utility settlement",
    accent: "from-[#0ea5e9] to-[#38bdf8]",
    surface: "bg-[#eff6ff] border-[#bfdbfe] text-[#0369a1]",
  },
  {
    id: "school-fees",
    title: "School Fees",
    subtitle: "Tuition, registration, and semester support",
    accent: "from-[#7c3aed] to-[#ec4899]",
    surface: "bg-[#faf5ff] border-[#ead8ff] text-[#6d28d9]",
  },
  {
    id: "housing",
    title: "Federal Housing Corporation",
    subtitle: "Housing installment and property-related payments",
    accent: "from-[#6d28d9] to-[#8b5cf6]",
    surface: "bg-[#f5f3ff] border-[#ddd6fe] text-[#5b21b6]",
  },
  {
    id: "tax",
    title: "Tax",
    subtitle: "Tax and government revenue-related payments",
    accent: "from-[#0f766e] to-[#14b8a6]",
    surface: "bg-[#f0fdfa] border-[#99f6e4] text-[#0f766e]",
  },
  {
    id: "electric-bill",
    title: "Electric bill",
    subtitle: "EEU meter top-up and electricity bill settlement",
    accent: "from-[#f59e0b] to-[#fb7185]",
    surface: "bg-[#fff7ed] border-[#fed7aa] text-[#c2410c]",
  },
] as const;

export type BillCategoryId = (typeof BILL_CATEGORIES)[number]["id"];

export const SUPPORTED_BANKS = [
  { code: "cbe", name: "Commercial Bank of Ethiopia", logo: "/banks/cbe-original.jpg", surface: "from-[#fff6e6] to-[#f8ebd0]", ring: "ring-[#e8d3a6]" },
  { code: "dashen", name: "Dashen Bank", logo: "/banks/dashen-original.png", surface: "from-[#eef2ff] to-[#dfe7ff]", ring: "ring-[#c6d2ff]" },
  { code: "awash", name: "Awash Bank", logo: "/banks/awash-original.jpg", surface: "from-[#fff6ee] to-[#e8f0ff]", ring: "ring-[#ead9cf]" },
  { code: "berhan", name: "Berhan Bank", logo: "/banks/berhan-original.jpg", surface: "from-[#fff9df] to-[#fff0c3]", ring: "ring-[#efdea0]" },
  { code: "boa", name: "Bank of Abyssinia", logo: "/banks/boa-original.png", surface: "from-[#fbf5e8] to-[#f5e7ce]", ring: "ring-[#e8d9bb]" },
  { code: "zemen", name: "Zemen Bank", logo: "/banks/zemen-original.jpg", surface: "from-[#fff1f3] to-[#ffe4e8]", ring: "ring-[#f5cfd6]" },
  { code: "nib", name: "Nib International Bank", logo: "/banks/nib-original.png", surface: "from-[#eefcf5] to-[#d8f2e4]", ring: "ring-[#c6e7d5]" },
  { code: "wegagen", name: "Wegagen Bank", logo: "/banks/wegagen-original.jpeg", surface: "from-[#fff3e7] to-[#ffe0c8]", ring: "ring-[#f3d7c3]" },
  { code: "oromia", name: "Coop Bank of Oromia", logo: "/banks/oromia-original.jpeg", surface: "from-[#e8f8ff] to-[#d6f1ff]", ring: "ring-[#c1e8f7]" },
  { code: "lion", name: "Lion International Bank", logo: "/banks/lion-original.jpeg", surface: "from-[#edf6ff] to-[#dceeff]", ring: "ring-[#d1e4f4]" },
  { code: "united", name: "United Bank", logo: "/banks/united.svg", surface: "from-[#fff7e5] to-[#f8efcf]", ring: "ring-[#eddcb4]" },
] as const;

export type BillBankCode = (typeof SUPPORTED_BANKS)[number]["code"];

export const PROVIDER_OPTIONS: Record<BillCategoryId, string[]> = {
  airtime: ["Ethio telecom prepaid", "Ethio telecom postpaid", "Mobile top-up reference"],
  "ethiopian-airlines": ["Ethiopian Airlines booking", "Travel desk invoice", "Ticket balance payment"],
  fuel: ["Fuel station voucher", "Transport fuel support", "Fleet fuel reference"],
  dstv: ["DSTV subscription", "Decoder renewal", "Satellite package account"],
  "us-visa": ["US visa fee receipt", "Embassy payment reference", "Appointment payment support"],
  waterbill: ["AAWSA customer account", "Water bill invoice", "Commercial water account"],
  "school-fees": ["Addis Ababa University", "ASTU", "School finance office", "Private school tuition"],
  housing: ["Federal Housing Corporation", "Housing installment account", "Property payment reference"],
  tax: ["ERCA tax notice", "TIN-based payment", "Government revenue invoice"],
  "electric-bill": ["Ethiopian Electric Utility", "Prepaid meter recharge", "Monthly electricity account"],
};

export const REFERENCE_LABELS: Record<BillCategoryId, string> = {
  airtime: "Mobile Number / Top-up Reference",
  "ethiopian-airlines": "PNR / Booking Reference",
  fuel: "Voucher Number / Fuel Reference",
  dstv: "Decoder Number / Subscription ID",
  "us-visa": "Receipt Number / Passport Reference",
  waterbill: "Water Account / Bill Number",
  "school-fees": "Student ID / Registration Number",
  housing: "House Number / Installment Reference",
  tax: "TIN / Tax Payment Reference",
  "electric-bill": "Meter Number / Customer Account",
};

export const HELP_TEXT: Record<BillCategoryId, string> = {
  airtime: "Use the Ethiopian mobile number exactly as it should receive the airtime top-up.",
  "ethiopian-airlines": "Use the booking or ticket reference exactly as shown by Ethiopian Airlines.",
  fuel: "Use the fuel voucher or account reference provided by the driver or business.",
  dstv: "Use the decoder or subscription number exactly as shown on the DSTV account.",
  "us-visa": "Use the visa receipt number or payment reference linked to the applicant.",
  waterbill: "Use the customer number shown on the latest water bill so the payment matches correctly.",
  "school-fees": "Use the student or registration number exactly as it appears on the fee notice.",
  housing: "Use the official housing or installment reference from the Federal Housing Corporation record.",
  tax: "Use the tax reference exactly as shown on the tax notice or payment slip.",
  "electric-bill": "Use the meter number or electricity account number shown on the latest bill.",
};

export type BillDetailField = {
  id: string;
  label: string;
  placeholder?: string;
  type?: "text" | "select";
  options?: string[];
  required?: boolean;
};

export const BILL_DETAIL_FIELDS: Record<BillCategoryId, BillDetailField[]> = {
  airtime: [],
  "ethiopian-airlines": [
    {
      id: "passengerName",
      label: "Passenger Name",
      placeholder: "Enter the traveler name shown on the booking",
      required: true,
    },
  ],
  fuel: [],
  dstv: [
    {
      id: "packageType",
      label: "Package Type",
      type: "select",
      options: ["Compact", "Compact Plus", "Premium", "Padi / Basic"],
      required: true,
    },
  ],
  "us-visa": [
    {
      id: "applicantName",
      label: "Applicant Name",
      placeholder: "Enter the visa applicant name",
      required: true,
    },
  ],
  waterbill: [],
  "school-fees": [
    {
      id: "studentName",
      label: "Student Name",
      placeholder: "Enter the student full name",
      required: true,
    },
    {
      id: "institutionName",
      label: "School / Institution",
      placeholder: "Enter the school or university name",
      required: true,
    },
  ],
  housing: [
    {
      id: "propertyOwner",
      label: "Property Owner Name",
      placeholder: "Enter the account holder name",
      required: true,
    },
  ],
  tax: [],
  "electric-bill": [],
};

export function withRemittanceBasePath(path: string) {
  return path.startsWith(APP_BASE_PATH) ? path : `${APP_BASE_PATH}${path}`;
}
