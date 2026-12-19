import dayjs from "dayjs";
import {
  CONFIRM_WINDOW_DAYS,
  DEPOSIT_STATUS,
  INSTALLMENT_STATUS,
  INTEREST_TYPE,
  PAY_FREQUENCY,
  PAY_FREQUENCY_LABELS
} from "@/api/fortune/deposit";

/** P1-1：账单编辑弹窗直接用后端返回的完整 bill，不再用期次行猜字段 */
export function pickBillForEditor(row: any): any | null {
  return row?.bill ?? null;
}

/** v1.0.8：仅已确认（有派生利息账单）的期次可删除；待收/作废行不显示删除 */
export function canDeleteInstallment(row: any): boolean {
  return !!row?.interestBillId;
}

/** v1.0.8：额外利息行有派生账单即可删除 */
export function canDeleteExtra(row: any): boolean {
  return !!row?.billId;
}

/** 期次删除二次确认文案：末期带本金时补一句本金流水同删、存单回存续中 */
export function removeInstallmentConfirmText(
  row: any,
  money: (v: number) => string
): string {
  const seq = row?.seq ?? "?";
  const amount = money(row?.actualAmount ?? row?.interestAmount ?? 0);
  let text = `删除第 ${seq} 期到账流水？删除后本期回到「待收」，累计已收将减少 ¥${amount}，可重新点【确认到账】。`;
  if (Number(row?.principalAmount) > 0) {
    text += `\n本金 ¥${money(row.principalAmount)} 的转账流水也会一起删除，存单回到「存续中」。`;
  }
  return text;
}

/** 额外利息删除二次确认文案 */
export function removeExtraConfirmText(
  row: any,
  money: (v: number) => string
): string {
  return `删除这笔额外利息 ¥${money(row?.amount ?? 0)}？删除后累计已收将减少 ¥${money(row?.amount ?? 0)}，该笔流水与附件一并删除。`;
}

/** 后端 LocalDateTime 序列化带 T：统一格式化为 yyyy-MM-dd HH:mm:ss，空值回「-」 */
export function formatDateTime(value?: string | null): string {
  if (!value) return "-";
  const d = dayjs(value);
  return d.isValid() ? d.format("YYYY-MM-DD HH:mm:ss") : "-";
}

/** 持有进度（%）：held/(held+remaining)，四舍五入 */
export function progressPercent(held: number, remaining: number): number {
  const total = held + remaining;
  if (total <= 0) return 0;
  return Math.round((held / total) * 100);
}

/** 待收且付息日 <= 今天+7天 才显示「确认到账」（含带本金的末期/到期一次） */
export function canConfirmInstallment(
  status: number,
  dueDate: string,
  today: string
): boolean {
  const openFrom = dayjs(today)
    .add(CONFIRM_WINDOW_DAYS, "day")
    .format("YYYY-MM-DD");
  return status === INSTALLMENT_STATUS.PENDING && dueDate <= openFrom;
}

/** 作废：仅存续中、无任何已确认期次、无额外利息 */
export function canCancelDeposit(
  status: number,
  confirmedCount: number,
  extraCount: number
): boolean {
  return (
    status === DEPOSIT_STATUS.ACTIVE && confirmedCount === 0 && extraCount === 0
  );
}

/** 付息方式文案：按频率给量词，避免按季/按年显示成「每月」 */
export function interestDesc(
  interestType: number,
  payFrequency?: number,
  payDay?: number
): string {
  if (interestType === INTEREST_TYPE.MATURITY) return "到期一次还本付息";
  const quantifier =
    payFrequency === PAY_FREQUENCY.MONTHLY
      ? "每月"
      : payFrequency === PAY_FREQUENCY.QUARTERLY
        ? "每季"
        : payFrequency === PAY_FREQUENCY.YEARLY
          ? "每年"
          : "每期";
  const freq = payFrequency ? (PAY_FREQUENCY_LABELS[payFrequency] ?? "") : "";
  return `按期付息 · ${freq} · ${quantifier} ${payDay ?? "-"} 号`;
}
