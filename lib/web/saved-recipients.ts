const STORAGE_KEY = "airx_saved_recipients";
const MAX_RECIPIENTS = 20;

export interface SavedRecipient {
  id: string;
  name: string;
  phone?: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  currency?: string;
  destinationCountry?: string;
  lastUsed: number;
}

export function getSavedRecipients(): SavedRecipient[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedRecipient[];
    return parsed.sort((a, b) => b.lastUsed - a.lastUsed);
  } catch {
    return [];
  }
}

export function saveRecipient(data: Omit<SavedRecipient, "id" | "lastUsed">): SavedRecipient {
  const recipients = getSavedRecipients();

  // Update existing entry if same account number + bank
  const existingIdx = recipients.findIndex(
    (r) => r.accountNumber === data.accountNumber && r.bankCode === data.bankCode
  );

  const record: SavedRecipient = {
    ...data,
    id: existingIdx >= 0 ? recipients[existingIdx].id : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    lastUsed: Date.now(),
  };

  if (existingIdx >= 0) {
    recipients[existingIdx] = record;
  } else {
    recipients.unshift(record);
  }

  const trimmed = recipients.slice(0, MAX_RECIPIENTS);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  return record;
}

export function removeRecipient(id: string): void {
  const recipients = getSavedRecipients().filter((r) => r.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recipients));
}

export function touchRecipient(id: string): void {
  const recipients = getSavedRecipients();
  const idx = recipients.findIndex((r) => r.id === id);
  if (idx >= 0) {
    recipients[idx].lastUsed = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recipients));
  }
}
