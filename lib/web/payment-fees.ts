export type PaymentMethod = "mastercard" | "visa" | "ach" | "wallet_balance";

interface FeeStructure {
  flat: number;
  percentRate: number;
  label: string;
}

const FEE_CONFIG: Record<PaymentMethod, FeeStructure> = {
  ach: { flat: 0.99, percentRate: 0, label: "US Bank (ACH)" },
  wallet_balance: { flat: 0.99, percentRate: 0.01, label: "AirX Wallet" },
  mastercard: { flat: 1.99, percentRate: 0.025, label: "Mastercard" },
  visa: { flat: 1.99, percentRate: 0.025, label: "Visa" },
};

export function calcFee(amountUsd: number, method: PaymentMethod): number {
  const cfg = FEE_CONFIG[method];
  return parseFloat((cfg.flat + amountUsd * cfg.percentRate).toFixed(2));
}

export function getFeeLabel(method: PaymentMethod): string {
  return FEE_CONFIG[method].label;
}

export function getFeeDescription(method: PaymentMethod): string {
  const cfg = FEE_CONFIG[method];
  if (cfg.percentRate === 0) return `$${cfg.flat.toFixed(2)} flat`;
  return `$${cfg.flat.toFixed(2)} + ${(cfg.percentRate * 100).toFixed(1)}%`;
}

export function getCheapestFee(amountUsd: number): { method: PaymentMethod; fee: number } {
  let best: { method: PaymentMethod; fee: number } = { method: "ach", fee: Infinity };
  for (const [method, cfg] of Object.entries(FEE_CONFIG) as [PaymentMethod, FeeStructure][]) {
    const fee = parseFloat((cfg.flat + amountUsd * cfg.percentRate).toFixed(2));
    if (fee < best.fee) best = { method, fee };
  }
  return best;
}
