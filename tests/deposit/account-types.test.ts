import { describe, expect, it } from "vitest";
import {
  ACCOUNT_TYPE,
  ACCOUNT_TYPE_CREATE_OPTIONS,
  ACCOUNT_TYPE_DEFAULT_ICON,
  ACCOUNT_TYPE_LABELS,
  ACCOUNT_TYPE_OPTIONS,
  getAccountTypeLabel
} from "@/utils/accountTypes";

describe("账户类型常量（含固定存款 5）", () => {
  it("ACCOUNT_TYPE 覆盖 1~5", () => {
    expect(ACCOUNT_TYPE).toEqual({
      CURRENT: 1,
      CREDIT: 2,
      ASSET: 3,
      LOAN: 4,
      DEPOSIT: 5
    });
  });

  it("LABELS 覆盖 1~5，5 显示为固定存款", () => {
    expect(Object.keys(ACCOUNT_TYPE_LABELS).map(Number).sort()).toEqual([
      1, 2, 3, 4, 5
    ]);
    expect(ACCOUNT_TYPE_LABELS[5]).toBe("固定存款");
  });

  it("选项列表含 5，但新建可选列表不含 5（存单账户只由建单生成）", () => {
    expect(ACCOUNT_TYPE_OPTIONS.map(o => o.value)).toEqual([1, 2, 3, 4, 5]);
    expect(ACCOUNT_TYPE_CREATE_OPTIONS.map(o => o.value)).toEqual([1, 2, 3, 4]);
    expect(
      ACCOUNT_TYPE_CREATE_OPTIONS.some(o => o.value === ACCOUNT_TYPE.DEPOSIT)
    ).toBe(false);
  });

  it("未知值兜底不抛错", () => {
    expect(() => getAccountTypeLabel(999)).not.toThrow();
    expect(getAccountTypeLabel(999)).toBe("未知");
    expect(ACCOUNT_TYPE_DEFAULT_ICON[5]).toBeTruthy();
  });
});
