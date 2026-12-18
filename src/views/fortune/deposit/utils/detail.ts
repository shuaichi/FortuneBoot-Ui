import { DEPOSIT_STATUS, INSTALLMENT_STATUS } from "@/api/fortune/deposit";

/** 持有进度（%）：held/(held+remaining)，四舍五入 */
export function progressPercent(held: number, remaining: number): number {
  const total = held + remaining;
  if (total <= 0) return 0;
  return Math.round((held / total) * 100);
}

/** 待收且付息日<=今天才显示「确认到账」 */
export function canConfirmInstallment(
  status: number,
  dueDate: string,
  today: string
): boolean {
  return status === INSTALLMENT_STATUS.PENDING && dueDate <= today;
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
