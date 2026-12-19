import { describe, expect, it, vi } from "vitest";

vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));

import {
  canCancelDeposit,
  canConfirmInstallment,
  canDeleteExtra,
  canDeleteInstallment,
  formatDateTime,
  interestDesc,
  pickBillForEditor,
  progressPercent,
  removeExtraConfirmText,
  removeInstallmentConfirmText
} from "@/views/fortune/deposit/utils/detail";
import {
  DEPOSIT_STATUS,
  INSTALLMENT_STATUS,
  INTEREST_TYPE,
  PAY_FREQUENCY
} from "@/api/fortune/deposit";

const today = "2026-12-18";

describe("存单详情纯逻辑", () => {
  it("进度 = held/(held+remaining)，薛单 11/171 → 6%", () => {
    expect(progressPercent(11, 171)).toBe(6);
    expect(progressPercent(0, 0)).toBe(0);
  });

  it("E四象限：due=today+7可/today+8不可/today-1可/非PENDING不可", () => {
    expect(
      canConfirmInstallment(INSTALLMENT_STATUS.PENDING, "2026-12-25", today)
    ).toBe(true); // today+7
    expect(
      canConfirmInstallment(INSTALLMENT_STATUS.PENDING, "2026-12-26", today)
    ).toBe(false); // today+8
    expect(
      canConfirmInstallment(INSTALLMENT_STATUS.PENDING, "2026-12-17", today)
    ).toBe(true); // today-1
    expect(
      canConfirmInstallment(INSTALLMENT_STATUS.CONFIRMED, "2026-12-25", today)
    ).toBe(false);
  });

  it("待收且 dueDate<=今天+7 才可确认；已确认/已作废/远期都不可", () => {
    expect(
      canConfirmInstallment(INSTALLMENT_STATUS.PENDING, "2026-12-10", today)
    ).toBe(true);
    expect(
      canConfirmInstallment(INSTALLMENT_STATUS.PENDING, today, today)
    ).toBe(true);
    expect(
      canConfirmInstallment(INSTALLMENT_STATUS.PENDING, "2027-01-10", today)
    ).toBe(false);
    expect(
      canConfirmInstallment(INSTALLMENT_STATUS.CONFIRMED, "2026-12-10", today)
    ).toBe(false);
    expect(
      canConfirmInstallment(INSTALLMENT_STATUS.VOIDED, "2026-12-10", today)
    ).toBe(false);
  });

  it("作废仅无已确认期次且无额外利息；存续中", () => {
    expect(canCancelDeposit(DEPOSIT_STATUS.ACTIVE, 0, 0)).toBe(true);
    expect(canCancelDeposit(DEPOSIT_STATUS.ACTIVE, 1, 0)).toBe(false);
    expect(canCancelDeposit(DEPOSIT_STATUS.ACTIVE, 0, 1)).toBe(false);
    expect(canCancelDeposit(DEPOSIT_STATUS.MATURED, 0, 0)).toBe(false);
  });

  it("付息方式按频率给量词，按季不写死「每月」（P1-2）", () => {
    expect(
      interestDesc(INTEREST_TYPE.PERIODIC, PAY_FREQUENCY.MONTHLY, 10)
    ).toContain("每月 10 号");
    expect(
      interestDesc(INTEREST_TYPE.PERIODIC, PAY_FREQUENCY.QUARTERLY, 10)
    ).toContain("每季 10 号");
    expect(
      interestDesc(INTEREST_TYPE.PERIODIC, PAY_FREQUENCY.YEARLY, 10)
    ).toContain("每年 10 号");
    expect(interestDesc(INTEREST_TYPE.MATURITY, undefined, undefined)).toBe(
      "到期一次还本付息"
    );
  });

  it("G-4：时间格式化去 T，空值回「-」", () => {
    expect(formatDateTime("2026-12-18T15:30:12")).toBe("2026-12-18 15:30:12");
    expect(formatDateTime("2026-12-18 15:30:12")).toBe("2026-12-18 15:30:12");
    expect(formatDateTime(null)).toBe("-");
  });

  it("P1-1：账单编辑弹窗取完整 bill，不猜字段/不覆盖标题", () => {
    const bill = {
      billId: 4,
      bookId: 1,
      title: "存单利息-薛的6月期9%存单-第1期",
      billType: 2,
      accountId: 1,
      accountName: "测试银行卡",
      amount: 1425.21,
      confirm: true,
      include: true,
      categoryAmountPair: [
        { categoryId: 13, categoryName: "理财收益", amount: 1425.21 }
      ]
    };
    const picked = pickBillForEditor({
      status: 2,
      interestBillId: 4,
      bill,
      principalAmount: 0
    });
    expect(picked).toBe(bill); // 原样传，不重新拼装
    expect(picked.accountId).toBe(1);
    expect(picked.billType).toBe(2); // 利息单=收入
    expect(picked.title).toBe("存单利息-薛的6月期9%存单-第1期");
    expect(picked.categoryAmountPair).toHaveLength(1);
    expect(pickBillForEditor({ status: 1 })).toBeNull(); // 未确认期次无 bill
  });

  it("v1.0.8 删除按钮显示条件：仅已确认期次/有账单的额外利息显示", () => {
    expect(canDeleteInstallment({ interestBillId: 12 })).toBe(true);
    expect(canDeleteInstallment({ status: 1 })).toBe(false); // 待收无 billId
    expect(canDeleteInstallment({ interestBillId: null })).toBe(false);
    expect(canDeleteExtra({ billId: 9 })).toBe(true);
    expect(canDeleteExtra({})).toBe(false);
  });

  it("v1.0.8 二次确认文案：末期补本金同删提示，金额原样", () => {
    const money = (v: number) => Number(v).toFixed(2);
    const normal = removeInstallmentConfirmText(
      { seq: 1, interestAmount: 1425.21, principalAmount: 0 },
      money
    );
    expect(normal).toContain("第 1 期");
    expect(normal).toContain("1425.21");
    expect(normal).not.toContain("本金");
    const final = removeInstallmentConfirmText(
      { seq: 6, actualAmount: 1173.7, principalAmount: 170000 },
      money
    );
    expect(final).toContain("本金");
    expect(final).toContain("170000.00");
    expect(final).toContain("存续中");
    expect(removeExtraConfirmText({ amount: 1700 }, money)).toContain(
      "1700.00"
    );
  });
});
