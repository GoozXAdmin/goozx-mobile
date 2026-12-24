/**
 * Banks GoozX is integrated with for remittance payouts. A bank belongs here only when it has a
 * live account lookup (POST /remittances/bank-account-lookup) and a live FX rate (GET /fx-rates/current).
 * Add a bank once both integrations are live.
 */
export interface PartnerBank {
  code: string; // as used by /remittances/bank-account-lookup and /fx-rates/current
  name: string;
  shortName: string;
  swiftCode: string;
  type: "bank" | "mobile_wallet";
  mastercardEnabled: boolean;
  settlementTime: string;
}

export const PARTNER_BANKS: PartnerBank[] = [
  {
    code: "dashen",
    name: "Dashen Bank",
    shortName: "Dashen",
    swiftCode: "DSHNETAA",
    type: "bank",
    mastercardEnabled: true,
    settlementTime: "Within 15 minutes",
  },
];

export const isPartnerBank = (code?: string) =>
  PARTNER_BANKS.some((b) => b.code === String(code || "").toLowerCase());
