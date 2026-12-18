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
