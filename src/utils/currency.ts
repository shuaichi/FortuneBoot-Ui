// Utility: currency symbol & multi-currency amount formatting helpers
// Provides cached retrieval of currency symbols by ISO 4217 code using Intl.NumberFormat
// and deterministic multi-currency formatting without hardcoded "¥" or "元".

const symbolCache = new Map<string, string>();

const EXPLICIT_CURRENCY_PREFIX: Record<string, string> = {
  CNY: "¥",
  RMB: "¥",
  USD: "$",
  EUR: "€",
  GBP: "£",
  HKD: "HK$",
  JPY: "JP¥",
  SGD: "S$",
  AUD: "A$",
  CAD: "CA$",
  TWD: "NT$",
  KRW: "₩"
};

export function getCurrencySymbol(
  code?: string,
  locale = "en",
  useNarrow = true
): string {
  if (!code) return "";
  const key = `${locale}-${useNarrow ? "narrow" : "wide"}-${code}`;
  const cached = symbolCache.get(key);
  if (cached) return cached;
  try {
    const parts = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      currencyDisplay: useNarrow ? "narrowSymbol" : "symbol",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).formatToParts(0);
    const sym = parts.find(p => p.type === "currency")?.value || code;
    symbolCache.set(key, sym);
    return sym;
  } catch {
    symbolCache.set(key, code);
    return code;
  }
}

export function resolveCurrencyPrefix(code?: string): string {
  const normalized = (code || "CNY").trim().toUpperCase();
  if (!normalized) return "¥";
  if (EXPLICIT_CURRENCY_PREFIX[normalized]) {
    return EXPLICIT_CURRENCY_PREFIX[normalized];
  }
  const sym = getCurrencySymbol(normalized, "en", false);
  return sym && sym !== normalized ? sym : `${normalized} `;
}

export interface FormatMoneyOptions {
  showPlus?: boolean;
  fractionDigits?: number;
  fallback?: string;
}

export function formatMoneyByCurrency(
  val: unknown,
  currencyCode?: string,
  options: FormatMoneyOptions = {}
): string {
  const { showPlus = false, fractionDigits = 2, fallback = "-" } = options;
  if (val == null || val === "") return fallback;
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  const sign = num < 0 ? "-" : showPlus && num > 0 ? "+" : "";
  const absText = Math.abs(num)
    .toFixed(fractionDigits)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const prefix = resolveCurrencyPrefix(currencyCode);
  return `${sign}${prefix}${absText}`;
}
