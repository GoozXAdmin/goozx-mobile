/**
 * Promotions and referrals.
 *
 * PLACEHOLDER: the website's promotions page (src/app/promotions/page.tsx) uses sample data typed
 * into the page, and the backend has no promotions or referral API yet. This file copies that
 * sample data so the screen is complete. To make it real, change getPromotions() to call the
 * backend and return the same shape; the screen doesn't need to change. Set IS_SAMPLE to false
 * then, which also removes the "Sample" label on the screen.
 */
export const IS_SAMPLE = true;

export type Promotion = {
  id: string;
  title: string;
  description: string;
  badge: string;
  kind: "active" | "ongoing" | "progress";
  icon: "flash-outline" | "gift-outline" | "star-outline";
  expires: string | null;
};

export type Referral = { name: string; date: string; status: "completed" | "pending"; reward: string };

export type PromotionsData = {
  referralCode: string;
  referralLink: string;
  rewardPerReferral: number;
  referrals: Referral[];
  promotions: Promotion[];
};

// Same values as the website's MOCK_REFERRALS and ACTIVE_PROMOTIONS.
const SAMPLE_REFERRALS: Referral[] = [
  { name: "Solen B.", date: "2024-03-01", status: "completed", reward: "$5.00" },
  { name: "Eyob T.", date: "2024-03-08", status: "completed", reward: "$5.00" },
  { name: "Meron A.", date: "2024-03-12", status: "pending", reward: "$5.00" },
];

const SAMPLE_PROMOTIONS: Promotion[] = [
  {
    id: "promo-spring",
    title: "Spring Bonus",
    description: "Send $100+ and pay zero fees on your next transfer. Valid until May 31.",
    badge: "Active",
    kind: "active",
    icon: "flash-outline",
    expires: "2024-05-31",
  },
  {
    id: "promo-refer5",
    title: "Refer & Earn $5",
    description: "Get $5 credit for every friend who completes their first transfer using your referral code.",
    badge: "Ongoing",
    kind: "ongoing",
    icon: "gift-outline",
    expires: null,
  },
  {
    id: "promo-loyalty",
    title: "Loyalty Milestone",
    description: "Send 10 or more transfers to earn a $20 bonus credit added to your wallet.",
    badge: "7/10",
    kind: "progress",
    icon: "star-outline",
    expires: null,
  },
];

/** Website rule for the code: AIRX- plus the first 6 letters of the email name. */
export function referralCodeFor(email?: string) {
  return email ? `AIRX-${email.split("@")[0].toUpperCase().slice(0, 6)}` : "AIRX-REF01";
}

export async function getPromotions(email?: string, _token?: string): Promise<PromotionsData> {
  // TODO(backend): replace with a request to the promotions/referrals API when it exists.
  const code = referralCodeFor(email);
  return {
    referralCode: code,
    referralLink: `https://demo.airxwave.com/remittance/signup?ref=${code}`,
    rewardPerReferral: 5,
    referrals: SAMPLE_REFERRALS,
    promotions: SAMPLE_PROMOTIONS,
  };
}
