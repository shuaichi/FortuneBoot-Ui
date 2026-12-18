import { INTEREST_TYPE } from "@/api/fortune/deposit";

export interface DepositFormValues {
  depositName?: string;
  bankAccountId?: number;
  principal?: number;
  annualRate?: number;
  startDate?: string;
  termMonths?: number;
  interestType?: number;
  payFrequency?: number;
  payDay?: number;
}

/** 返回错误文案；合法返回 null。与后端校验口径一致。 */
export function validateAddForm(v: DepositFormValues): string | null {
  if (!v.bankAccountId) return "请选择银行卡";
  if (v.principal == null || v.principal <= 0) return "本金必须大于 0";
  if (Math.round(v.principal * 100) !== v.principal * 100)
    return "本金最多 2 位小数";
  if (v.annualRate == null || v.annualRate <= 0 || v.annualRate > 100)
    return "年利率必须在 (0, 100] 之间";
  if (v.termMonths == null || v.termMonths < 1 || v.termMonths > 360)
    return "期限必须在 1~360 个月之间";
  if (v.interestType === INTEREST_TYPE.PERIODIC) {
    if (!v.payFrequency) return "请选择付息频率";
    if (v.payDay == null || v.payDay < 1 || v.payDay > 31)
      return "付息日必须在 1~31 之间";
  }
  return null;
}
