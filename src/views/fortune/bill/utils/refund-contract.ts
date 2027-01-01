import Decimal from "decimal.js";
import type { BillRefundStatus, BillVo } from "@/api/fortune/bill";
import { BILL_TYPE_REFUND } from "@/views/fortune/finance-order/utils/order-contract";

export { BILL_TYPE_REFUND };

export const REFUND_TOLERANCE = new Decimal("0.0001");

export const REFUND_STATUS_META: Readonly<
  Record<
    BillRefundStatus,
    {
      label: string;
      tagType: "info" | "warning" | "success";
    }
  >
> = {
  NONE: { label: "未退款", tagType: "info" },
  PARTIAL: { label: "部分退款", tagType: "warning" },
  FULL: { label: "已全额退款", tagType: "success" }
};

export interface RefundMetrics {
  originAmount: number;
  refundedAmount: number;
  remainingAmount: number;
  status: BillRefundStatus;
}

function toSafeNonNegativeDecimal(raw: unknown): Decimal {
  if (raw == null || raw === "") return new Decimal(0);
  try {
    const d = new Decimal(String(raw));
    if (!d.isFinite() || d.isNegative()) return new Decimal(0);
    return d;
  } catch {
    return new Decimal(0);
  }
}

/**
 * 基于 Decimal.js 精确计算原支出单的退款指标（原单金额、累计已退、剩余可退上限及退款状态）。
 */
export function resolveRefundMetrics(
  bill?: Pick<
    BillVo,
    "amount" | "refundedAmount" | "refundableRemainingAmount" | "refundStatus"
  > | null
): RefundMetrics {
  const originDec = toSafeNonNegativeDecimal(bill?.amount);
  const refundedDec = toSafeNonNegativeDecimal(bill?.refundedAmount);
  const rawRemainingDec =
    bill?.refundableRemainingAmount != null &&
    bill.refundableRemainingAmount !== ""
      ? toSafeNonNegativeDecimal(bill.refundableRemainingAmount)
      : Decimal.max(0, originDec.minus(refundedDec));

  let status: BillRefundStatus;
  if (
    bill?.refundStatus === "NONE" ||
    bill?.refundStatus === "PARTIAL" ||
    bill?.refundStatus === "FULL"
  ) {
    status = bill.refundStatus;
  } else if (refundedDec.lte(REFUND_TOLERANCE)) {
    status = "NONE";
  } else if (rawRemainingDec.lte(REFUND_TOLERANCE)) {
    status = "FULL";
  } else {
    status = "PARTIAL";
  }

  return {
    originAmount: originDec.toDecimalPlaces(2).toNumber(),
    refundedAmount: refundedDec.toDecimalPlaces(2).toNumber(),
    remainingAmount: rawRemainingDec.toDecimalPlaces(2).toNumber(),
    status
  };
}

/**
 * 判断某笔账单是否允许发起关联退款：
 * 仅同账本有效普通支出单（billType=1、非回收站、非退款单、非单据/存单派生流水、refundStatus !== 'FULL' 且剩余可退 > 0）允许发起退款。
 */
export function canInitiateRefund(row?: BillVo | null): boolean {
  if (!row) return false;
  if (row.billType !== 1) return false;
  if (row.recycleBin) return false;
  if (row.refundOfBillId != null) return false;
  if (row.orderId != null || row.depositId != null) return false;
  const metrics = resolveRefundMetrics(row);
  if (metrics.status === "FULL") return false;
  return new Decimal(metrics.remainingAmount).gt(REFUND_TOLERANCE);
}

/**
 * 判断账单是否允许作为普通新增账单复制：
 * 余额调整（4）、关联退款单（13）及受限存单派生流水不可通过普通新增复制。
 */
export function canCopyOrdinaryBill(
  row?: BillVo | null,
  allowDepositCopy = true
): boolean {
  if (!row) return false;
  if (row.billType === 4 || row.billType === BILL_TYPE_REFUND) return false;
  return allowDepositCopy;
}

/**
 * 构建默认退款标题（截断至服务端 50 字符上限）。
 */
export function buildDefaultRefundTitle(originTitle?: string | null): string {
  const base = originTitle?.trim() || "支出";
  const candidate = `退款 · ${base}`;
  return candidate.length <= 50 ? candidate : candidate.slice(0, 50);
}

/**
 * 生成单次退款弹窗生命周期内稳定的 UUID v4 幂等键。
 */
export function generateRefundRequestId(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, ch => {
    const r = (Math.random() * 16) | 0;
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
