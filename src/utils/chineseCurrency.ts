/**
 * 金融金额大写转换与存单年利率格式化工具（PRD v2.1 §3.2.2 & §4.3）
 *
 * 【工程约束 / 防误报】
 * 1. `toChineseFinancialUppercase` 严格限定仅在 `currencyCode === "CNY"`（或未指定默认人民币）时输出中文会计大写；
 *    当存单币种为 USD / EUR / HKD / GBP 等外币时必须返回空字符串 `""`，绝不渲染“人民币壹万...元整”谬误。
 * 2. `formatAnnualRate` 保留 2~4 位有效小数（如 2.4 -> 2.40%，1.855 -> 1.855%，1.7525 -> 1.7525%），
 *    防止银行 LPR 加点或外币定存 4 位小数利率被粗糙 `toFixed(2)` 截断。
 */

const CN_DIGITS = ["零", "壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖"];
const CN_RADICES = ["", "拾", "佰", "仟"];
const CN_BIG_RADICES = ["", "万", "亿", "兆"];

export function isCnyCurrency(currencyCode?: string | null): boolean {
  const normalized = (currencyCode ?? "CNY").trim().toUpperCase();
  return normalized === "" || normalized === "CNY" || normalized === "RMB";
}

export function toChineseFinancialUppercase(
  amount: unknown,
  currencyCode?: string | null
): string {
  if (!isCnyCurrency(currencyCode)) {
    return "";
  }
  if (amount == null || amount === "") {
    return "";
  }
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    return "";
  }
  if (Math.abs(numeric) > 999999999999.99) {
    return "";
  }

  const signPrefix = numeric < 0 ? "负" : "";
  const totalCents = Math.round(Math.abs(numeric) * 100);
  if (totalCents === 0) {
    return "人民币零元整";
  }

  const integerPart = Math.floor(totalCents / 100);
  const jiao = Math.floor((totalCents % 100) / 10);
  const fen = totalCents % 10;

  let intResult = "";
  if (integerPart > 0) {
    const intStr = String(integerPart);
    let zeroCount = 0;
    for (let i = 0; i < intStr.length; i++) {
      const pos = intStr.length - 1 - i;
      const quotient = Math.floor(pos / 4);
      const modulus = pos % 4;
      const digit = Number(intStr.charAt(i));

      if (digit === 0) {
        zeroCount++;
      } else {
        if (zeroCount > 0) {
          intResult += CN_DIGITS[0];
        }
        zeroCount = 0;
        intResult += CN_DIGITS[digit] + CN_RADICES[modulus];
      }

      if (modulus === 0 && zeroCount < 4) {
        intResult += CN_BIG_RADICES[quotient];
        zeroCount = 0;
      }
    }
    intResult += "元";
  }

  let decResult = "";
  if (jiao === 0 && fen === 0) {
    decResult = "整";
  } else {
    if (jiao > 0) {
      decResult += `${CN_DIGITS[jiao]}角`;
    } else if (integerPart > 0 && fen > 0) {
      decResult += "零";
    }
    if (fen > 0) {
      if (integerPart === 0 && jiao === 0) {
        intResult = "零元";
        decResult = `零${CN_DIGITS[fen]}分`;
      } else {
        decResult += `${CN_DIGITS[fen]}分`;
      }
    } else if (integerPart === 0 && jiao > 0) {
      intResult = "零元";
    }
  }

  return `人民币${signPrefix}${intResult}${decResult}`;
}

export function formatAnnualRate(rate: unknown, fallback = "-"): string {
  if (rate == null || rate === "") {
    return fallback;
  }
  const num = Number(rate);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  const fixed4 = num.toFixed(4);
  const trimmed = fixed4
    .replace(/0+$/, "")
    .replace(/\.$/, "")
    .replace(/^(-?\d+)$/, "$1.00")
    .replace(/^(-?\d+\.\d)$/, "$10");
  return `${trimmed}%`;
}
