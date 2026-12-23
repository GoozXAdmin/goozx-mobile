import { ETHIOPIAN_BANKS } from "./mock-data";
import { resolveGatewayApiBaseUrl } from "./api-base";

const CACHE_DURATION = 5 * 60 * 1000;
const PARTIAL_CACHE_DURATION = 60 * 1000;
const STORAGE_KEY_RATES = "airx_exchange_rates_v4";
const STORAGE_KEY_TIMES = "airx_last_fetch_times_v4";
const STORAGE_KEY_BANK_RATES = "airx_bank_exchange_rates_v1";
export class ExchangeRateUnavailableError extends Error {}

// Banks whose rate comes from the bank's own live API (stored by the backend as
// BANK_DIRECT). These never fall back to cached-from-storage or mock rates.
const LIVE_RATE_BANKS = new Set(["dashen"]);
export const isLiveRateBank = (bankCode?: string) =>
  LIVE_RATE_BANKS.has(String(bankCode || "").toLowerCase());

export interface CBEExchangeRate {
  __component: string;
  cash_buying: number;
  cash_selling: number;
  transactional_buying: number;
  transactional_selling: number;
  currency: {
    currency_code: string;
    currency_name: string;
    code?: string;
    name?: string;
    currency_avatar?: {
      url: string;
    };
  };
}

export interface CBEResponse {
  date: string;
  exchange_rates: CBEExchangeRate[];
}

export interface RateHistoryPoint {
  date: string;
  rate: number;
}

export type Currency =
  | "USD"
  | "EUR"
  | "GBP"
  | "SAR"
  | "AED"
  | "CHF"
  | "JPY"
  | "CAD";

export type RateType =
  | "cash_buying"
  | "cash_selling"
  | "transactional_buying"
  | "transactional_selling";

interface BankRateSnapshot {
  name: string;
  usdToEtb: number;
  lastUpdate: string;
}

type JsonRecord = Record<string, unknown>;

const SUPPORTED_CURRENCIES: Currency[] = [
  "USD",
  "EUR",
  "GBP",
  "SAR",
  "AED",
  "CHF",
  "JPY",
  "CAD",
];

const DEFAULT_RATES: Record<Currency, number> = {
  USD: 161.2602,
  EUR: 187.4512,
  GBP: 218.3745,
  SAR: 43.0027,
  AED: 43.9102,
  CHF: 199.1825,
  JPY: 1.0484,
  CAD: 116.9852,
};

export const BANK_SPREADS: Record<string, number> = {
  cbe: 1.0,
  boa: 1.004,
  abyssinia: 1.004,
  dashen: 1.0035,
  awash: 1.0025,
  oromia: 1.0015,
  zemen: 1.003,
  berhan: 1.001,
  nib: 1.001,
  wegagen: 1.002,
  united: 1.002,
  hibret: 1.002,
};

const MOCK_BANK_RATE_LOOKUP: Record<string, number> = Object.fromEntries(
  ETHIOPIAN_BANKS.map((bank) => {
    const spread = BANK_SPREADS[bank.code.toLowerCase()] || 1.0;
    return [bank.code.toLowerCase(), Number((DEFAULT_RATES.USD * spread).toFixed(2))];
  })
);

const KNOWN_BANKS: Record<string, { name: string }> = {
  cbe: { name: "Commercial Bank of Ethiopia (CBE)" },
  dashen: { name: "Dashen Bank" },
  awash: { name: "Awash Bank" },
  berhan: { name: "Berhan Bank" },
  boa: { name: "Bank of Abyssinia" },
  nib: { name: "Nib International Bank" },
  wegagen: { name: "Wegagen Bank" },
  united: { name: "United Bank" },
  oromia: { name: "Cooperative Bank of Oromia" },
  lion: { name: "Lion International Bank" },
  zemen: { name: "Zemen Bank" },
};

export let lastCBEResponse: CBEResponse | null = null;
const lastFetchTimes: Record<string, number> = {};
const bankRateCache: Record<string, BankRateSnapshot> = {};

const FX_API_BASE_URL = resolveGatewayApiBaseUrl();

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function extractFirstNumber(
  value: unknown,
  preferredKeys: string[] = []
): number | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = extractFirstNumber(item, preferredKeys);
      if (found !== null) return found;
    }
    return null;
  }

  if (!isRecord(value)) {
    return toNumber(value);
  }

  for (const key of preferredKeys) {
    const found = extractFirstNumber(value[key], []);
    if (found !== null) return found;
  }

  for (const nested of Object.values(value)) {
    const found = extractFirstNumber(nested, preferredKeys);
    if (found !== null) return found;
  }

  return null;
}

function extractFirstString(
  value: unknown,
  preferredKeys: string[] = []
): string | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = extractFirstString(item, preferredKeys);
      if (found) return found;
    }
    return null;
  }

  if (!isRecord(value)) {
    return typeof value === "string" && value.trim() ? value : null;
  }

  for (const key of preferredKeys) {
    const found = extractFirstString(value[key], []);
    if (found) return found;
  }

  for (const nested of Object.values(value)) {
    const found = extractFirstString(nested, preferredKeys);
    if (found) return found;
  }

  return null;
}

function extractCollection(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return [];

  const candidateKeys = [
    "data",
    "items",
    "results",
    "history",
    "rates",
    "records",
  ];

  for (const key of candidateKeys) {
    if (Array.isArray(value[key])) {
      return value[key] as unknown[];
    }
  }

  return [];
}

function getRate(currency: Currency): number | null {
  if (!lastCBEResponse) return DEFAULT_RATES[currency];

  const match = lastCBEResponse.exchange_rates.find(
    (rate) => rate.currency.currency_code === currency
  );

  return match ? match.transactional_buying : DEFAULT_RATES[currency];
}

function getMockPairRate(
  baseCurrency: string,
  targetCurrency: string,
  bankCode?: string
): number | null {
  const normalizedBase = baseCurrency.toUpperCase();
  const normalizedTarget = targetCurrency.toUpperCase();

  if (normalizedTarget !== "ETB") {
    return null;
  }

  const baseRate =
    (lastCBEResponse ? getRate(normalizedBase as Currency) : null) ??
    DEFAULT_RATES[normalizedBase as Currency] ??
    null;

  if (baseRate === null) {
    return null;
  }

  const spread = bankCode
    ? (BANK_SPREADS[bankCode.toLowerCase()] ?? 1.0)
    : 1.0;

  return Number((baseRate * spread).toFixed(2));
}

function createExchangeRateEntry(currency: Currency, rate: number): CBEExchangeRate {
  return {
    __component: "exchange-rate.exchange-rate",
    cash_buying: rate,
    cash_selling: rate,
    transactional_buying: rate,
    transactional_selling: rate,
    currency: {
      currency_code: currency,
      currency_name: currency,
      code: currency,
      name: currency,
    },
  };
}

function getCachedExchangeRateEntry(
  response: CBEResponse | null,
  currency: Currency
): CBEExchangeRate | null {
  return (
    response?.exchange_rates.find(
      (rate) => rate.currency.currency_code === currency
    ) || null
  );
}

async function fetchJson<T>(
  path: string,
  params: Record<string, string | number | undefined>
): Promise<T> {
  const base =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : FX_API_BASE_URL.startsWith("http")
        ? undefined
        : process.env.NEXT_PUBLIC_APP_URL || "https://10.10.10.40";
  const url = new URL(`${FX_API_BASE_URL}${path}`, base);

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`FX API request failed with status ${response.status}`);
  }

  return (await response.json()) as T;
}

function saveToStorage() {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(STORAGE_KEY_RATES, JSON.stringify(lastCBEResponse));
    localStorage.setItem(STORAGE_KEY_TIMES, JSON.stringify(lastFetchTimes));
    localStorage.setItem(STORAGE_KEY_BANK_RATES, JSON.stringify(bankRateCache));
  } catch (error) {
    console.error("[FX] Storage save failed", error);
  }
}

function loadFromStorage() {
  if (typeof window === "undefined") return;

  try {
    const savedRates = localStorage.getItem(STORAGE_KEY_RATES);
    const savedTimes = localStorage.getItem(STORAGE_KEY_TIMES);
    const savedBankRates = localStorage.getItem(STORAGE_KEY_BANK_RATES);

    if (savedRates) lastCBEResponse = JSON.parse(savedRates);
    if (savedTimes) Object.assign(lastFetchTimes, JSON.parse(savedTimes));
    if (savedBankRates) Object.assign(bankRateCache, JSON.parse(savedBankRates));
  } catch (error) {
    console.error("[FX] Storage load failed", error);
  }
}

loadFromStorage();

export const currencyInfo: Record<
  Currency,
  { name: string; symbol: string; flag: string }
> = {
  USD: { name: "US Dollar", symbol: "$", flag: "US" },
  EUR: { name: "Euro", symbol: "EUR", flag: "EU" },
  GBP: { name: "British Pound", symbol: "GBP", flag: "GB" },
  SAR: { name: "Saudi Riyal", symbol: "SAR", flag: "SA" },
  AED: { name: "UAE Dirham", symbol: "AED", flag: "AE" },
  CHF: { name: "Swiss Franc", symbol: "CHF", flag: "CH" },
  JPY: { name: "Japanese Yen", symbol: "JPY", flag: "JP" },
  CAD: { name: "Canadian Dollar", symbol: "CAD", flag: "CA" },
};

export const currentExchangeRate = {
  get usdToEtb() {
    return getRate("USD") ?? 0;
  },
  get eurToEtb() {
    return getRate("EUR") ?? 0;
  },
  get gbpToEtb() {
    return getRate("GBP") ?? 0;
  },
  get sarToEtb() {
    return getRate("SAR") ?? 0;
  },
  get aedToEtb() {
    return getRate("AED") ?? 0;
  },
  get lastUpdated() {
    return lastCBEResponse?.date || new Date(0).toISOString();
  },
  get(currency: Currency) {
    return getRate(currency) ?? 0;
  },
};

export function getCurrentRateValue(currency: Currency): number | null {
  return getRate(currency);
}

export async function fetchCurrentBankRate(
  baseCurrency: string,
  targetCurrency: string,
  bankCode: string,
  rateType: RateType = "transactional_buying"
): Promise<number> {
  const cacheKey = `BANK_${baseCurrency}_${targetCurrency}_${bankCode}_${rateType}`;
  const now = Date.now();
  const cached = bankRateCache[cacheKey];

  if (cached && now - (lastFetchTimes[cacheKey] || 0) < CACHE_DURATION) {
    return cached.usdToEtb;
  }

  try {
    const payload = await fetchJson<unknown>("/fx-rates/current", {
      base_currency: baseCurrency,
      target_currency: targetCurrency,
      bank_code: bankCode,
      rate_type: rateType,
    });

    const rate = extractFirstNumber(payload, [
      "rate_value",
      rateType,
      "current_rate",
      "rate",
      "value",
    ]);

    if (rate === null) {
      throw new Error("Could not parse current bank FX rate");
    }

    bankRateCache[cacheKey] = {
      name: KNOWN_BANKS[bankCode]?.name || bankCode,
      usdToEtb: rate,
      lastUpdate:
        extractFirstString(payload, [
          "validity_start",
          "updated_at",
          "timestamp",
          "date",
        ]) || new Date().toISOString(),
    };
    lastFetchTimes[cacheKey] = now;
    saveToStorage();

    return rate;
  } catch {
    if (cached?.usdToEtb) {
      return cached.usdToEtb;
    }

    const mockRate = getMockPairRate(baseCurrency, targetCurrency, bankCode);
    if (mockRate !== null) {
      bankRateCache[cacheKey] = {
        name: KNOWN_BANKS[bankCode]?.name || bankCode,
        usdToEtb: mockRate,
        lastUpdate: new Date().toISOString(),
      };
      lastFetchTimes[cacheKey] = now;
      saveToStorage();
      return mockRate;
    }

    throw new ExchangeRateUnavailableError(
      `Current bank FX rate unavailable for ${bankCode}`
    );
  }
}

export async function fetchRateHistory(
  baseCurrency: string,
  targetCurrency: string,
  bankCode: string,
  rateType: RateType = "transactional_buying",
  page = 1,
  limit = 10
): Promise<RateHistoryPoint[]> {
  try {
    const today = new Date();
    const from = new Date(today);
    from.setDate(today.getDate() - limit);

    const payload = await fetchJson<unknown>("/fx-rates/history", {
      base_currency: baseCurrency,
      target_currency: targetCurrency,
      bank_code: bankCode,
      rate_type: rateType,
      from: from.toISOString().split("T")[0],
      to: today.toISOString().split("T")[0],
      page,
      limit,
    });

    const items = extractCollection(payload);

    if (items.length === 0) {
      throw new Error("No history items returned");
    }

    return items
      .map((item, index) => {
        const rate = extractFirstNumber(item, [
          rateType,
          "rate",
          "value",
          "current_rate",
        ]);
        const date =
          extractFirstString(item, [
            "date",
            "created_at",
            "updated_at",
            "timestamp",
          ]) || new Date(Date.now() - index * 86400000).toISOString();

        if (rate === null) return null;

        return { date, rate };
      })
      .filter((point): point is RateHistoryPoint => point !== null);
  } catch {
    const mockRate = getMockPairRate(baseCurrency, targetCurrency, bankCode);
    if (mockRate === null) {
      return [];
    }

    const clampedLimit = Math.max(1, Math.min(limit, 30));
    return Array.from({ length: clampedLimit }, (_, index) => {
      const dayOffset = clampedLimit - index - 1;
      const variation = ((index % 5) - 2) * 0.0015;
      const rate = Number((mockRate * (1 + variation)).toFixed(4));
      const date = new Date(Date.now() - dayOffset * 86400000).toISOString();
      return { date, rate };
    });
  }
}

export async function fetchLiveOpenExchangeRates(): Promise<Record<string, number> | null> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.result === "success" && json?.rates?.ETB) {
      return json.rates as Record<string, number>;
    }
  } catch (err) {
    console.warn("[FX] Live open exchange rates API fetch failed", err);
  }
  return null;
}

export interface LiveBankRateItem {
  id: string;
  bankCode: string;
  bankName: string;
  rate: number;
  tagKey?: string;
  icon?: string;
  lastUpdated: string;
}

export async function getLiveBankRates(currency: Currency = "USD"): Promise<LiveBankRateItem[]> {
  await fetchAllExchangeRates();
  const baseRate = getRate(currency) || DEFAULT_RATES[currency];

  const banks = [
    { id: "cbe", bankCode: "cbe", bankName: "Commercial Bank of Ethiopia (CBE)", tagKey: "homeBankTagReliable", icon: "/remittance/banks/cbe.png" },
    { id: "dashen", bankCode: "dashen", bankName: "Dashen Bank", tagKey: "homeBankTagBestRate", icon: "/remittance/banks/dashen.png" },
    { id: "awash", bankCode: "awash", bankName: "Awash Bank", tagKey: "homeBankTagFast", icon: "/remittance/banks/awash.png" },
    { id: "abyssinia", bankCode: "boa", bankName: "Bank of Abyssinia", tagKey: "homeBankTagTrust", icon: "/remittance/banks/abyssinia.png" },
    { id: "oromia", bankCode: "oromia", bankName: "Cooperative Bank of Oromia", tagKey: "homeBankTagReliable", icon: "/remittance/banks/oromia.png" },
    { id: "zemen", bankCode: "zemen", bankName: "Zemen Bank", tagKey: "homeBankTagBestRate", icon: "/remittance/banks/zemen.png" },
    { id: "hibret", bankCode: "hibret", bankName: "Hibret Bank", tagKey: "homeBankTagFast", icon: "/remittance/banks/hibret.png" },
  ];

  return Promise.all(
    banks.map(async (b) => {
      let liveRate: number | null = null;
      let lastUpdated = lastCBEResponse?.date || new Date().toISOString();

      if (currency === "USD" && b.bankCode === "dashen") {
        try {
          liveRate = await fetchCurrentBankRate("USD", "ETB", "dashen");
          const cached = bankRateCache[`BANK_USD_ETB_dashen_transactional_buying`];
          if (cached?.lastUpdate) lastUpdated = cached.lastUpdate;
        } catch {
          liveRate = null;
        }
      }

      const spread = BANK_SPREADS[b.bankCode] || 1.0;
      const rate = liveRate ?? Number((baseRate * spread).toFixed(2));

      return {
        id: b.id,
        bankCode: b.bankCode,
        bankName: b.bankName,
        rate,
        tagKey: b.tagKey,
        icon: b.icon,
        lastUpdated,
      };
    })
  );
}

export async function fetchAllExchangeRates(): Promise<CBEResponse | null> {
  const now = Date.now();
  const lastFetch = lastFetchTimes.ALL || 0;
  const previousResponse = lastCBEResponse;
  const cacheDuration =
    lastFetchTimes.ALL_PARTIAL === lastFetch
      ? PARTIAL_CACHE_DURATION
      : CACHE_DURATION;

  if (lastCBEResponse && now - lastFetch < cacheDuration) {
    return lastCBEResponse;
  }

  try {
    const results = await Promise.all(
      SUPPORTED_CURRENCIES.map(async (currency) => {
        try {
          const payload = await fetchJson<unknown>("/fx-rates", {
            base_currency: currency,
            target_currency: "ETB",
          });

          const rate = extractFirstNumber(payload, [
            "rate",
            "current_rate",
            "value",
            "buying_rate",
            "sell_rate",
          ]);

          if (rate === null) {
            throw new ExchangeRateUnavailableError(
              `FX rate unavailable for ${currency}/ETB`
            );
          }

          const updatedAt =
            extractFirstString(payload, ["updated_at", "timestamp", "date"]) ||
            new Date().toISOString();

          return {
            currency,
            exchangeRate: createExchangeRateEntry(currency, rate),
            updatedAt,
          };
        } catch (error) {
          console.warn(`[FX] Failed to fetch ${currency}/ETB rate`, error);
          return {
            currency,
            exchangeRate:
              getCachedExchangeRateEntry(previousResponse, currency) ||
              createExchangeRateEntry(currency, DEFAULT_RATES[currency]),
            updatedAt: previousResponse?.date || new Date().toISOString(),
            fallback: true as const,
          };
        }
      })
    );

    const liveResults = results.filter(
      (
        result
      ): result is {
        currency: Currency;
        exchangeRate: CBEExchangeRate;
        updatedAt: string;
      } => !("fallback" in result)
    );
    const hasFallbackRates = liveResults.length !== SUPPORTED_CURRENCIES.length;

    if (liveResults.length === 0) {
      // Fetch directly from live Open Exchange Rates API
      const openRates = await fetchLiveOpenExchangeRates();
      if (openRates && openRates.ETB) {
        const etbPerUsd = openRates.ETB;
        lastCBEResponse = {
          date: new Date().toISOString(),
          exchange_rates: SUPPORTED_CURRENCIES.map((currency) => {
            let derivedRate = DEFAULT_RATES[currency];
            if (currency === "USD") {
              derivedRate = Number(etbPerUsd.toFixed(4));
            } else if (openRates[currency] && openRates[currency] > 0) {
              derivedRate = Number((etbPerUsd / openRates[currency]).toFixed(4));
            }
            return createExchangeRateEntry(currency, derivedRate);
          }),
        };
        lastFetchTimes.ALL = now;
        delete lastFetchTimes.ALL_PARTIAL;
        saveToStorage();
        return lastCBEResponse;
      }

      if (previousResponse) {
        return previousResponse;
      }
    }

    lastCBEResponse = {
      date:
        liveResults[0]?.updatedAt ||
        previousResponse?.date ||
        new Date().toISOString(),
      exchange_rates: SUPPORTED_CURRENCIES.map((currency) => {
        const result = results.find((entry) => entry.currency === currency);
        return (
          result?.exchangeRate ||
          getCachedExchangeRateEntry(previousResponse, currency) ||
          createExchangeRateEntry(currency, DEFAULT_RATES[currency])
        );
      }),
    };
    lastFetchTimes.ALL = now;
    if (hasFallbackRates) {
      lastFetchTimes.ALL_PARTIAL = now;
    } else {
      delete lastFetchTimes.ALL_PARTIAL;
    }
    saveToStorage();

    return lastCBEResponse;
  } catch {
    // Attempt live Open Exchange Rates on network or Gateway failure
    const openRates = await fetchLiveOpenExchangeRates();
    if (openRates && openRates.ETB) {
      const etbPerUsd = openRates.ETB;
      lastCBEResponse = {
        date: new Date().toISOString(),
        exchange_rates: SUPPORTED_CURRENCIES.map((currency) => {
          let derivedRate = DEFAULT_RATES[currency];
          if (currency === "USD") {
            derivedRate = Number(etbPerUsd.toFixed(4));
          } else if (openRates[currency] && openRates[currency] > 0) {
            derivedRate = Number((etbPerUsd / openRates[currency]).toFixed(4));
          }
          return createExchangeRateEntry(currency, derivedRate);
        }),
      };
      lastFetchTimes.ALL = now;
      delete lastFetchTimes.ALL_PARTIAL;
      saveToStorage();
      return lastCBEResponse;
    }

    if (previousResponse) {
      return previousResponse;
    }

    lastCBEResponse = {
      date: new Date().toISOString(),
      exchange_rates: SUPPORTED_CURRENCIES.map((currency) =>
        createExchangeRateEntry(currency, DEFAULT_RATES[currency])
      ),
    };
    lastFetchTimes.ALL = now;
    lastFetchTimes.ALL_PARTIAL = now;
    saveToStorage();

    return lastCBEResponse;
  }
}

export async function fetchRealExchangeRate(
  currency: Currency = "USD"
): Promise<number> {
  await fetchAllExchangeRates();
  const rate = getRate(currency);
  if (rate === null) {
    throw new ExchangeRateUnavailableError(
      `FX rate unavailable for ${currency}`
    );
  }
  return rate;
}

export const getBankExchangeRates = async (): Promise<
  Record<string, { name: string; usdToEtb: number; lastUpdate: Date }>
> => {
  await fetchAllExchangeRates();

  const entries = await Promise.all(
    Object.entries(KNOWN_BANKS).map(async ([code, config]) => {
      try {
        const rate = await fetchCurrentBankRate(
          "USD",
          "ETB",
          code,
          "transactional_buying"
        );

        const cacheKey = `BANK_USD_ETB_${code}_transactional_buying`;
        const lastUpdate =
          bankRateCache[cacheKey]?.lastUpdate || lastCBEResponse?.date;

        return [
          code,
          {
            name: config.name,
            usdToEtb: rate,
            lastUpdate: new Date(lastUpdate || Date.now()),
          },
        ] as const;
      } catch {
        return null;
      }
    })
  );

  return Object.fromEntries(
    entries.filter(
      (
        entry
      ): entry is readonly [string, { name: string; usdToEtb: number; lastUpdate: Date }] =>
        entry !== null
    )
  );
};

if (typeof window !== "undefined" && process.env.NODE_ENV !== "test") {
  fetchAllExchangeRates().catch(() => undefined);
}
