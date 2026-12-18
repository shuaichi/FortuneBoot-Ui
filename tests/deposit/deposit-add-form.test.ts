import { describe, expect, it, vi } from "vitest";

vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));
import { validateAddForm } from "@/views/fortune/deposit/utils/form";
import { INTEREST_TYPE } from "@/api/fortune/deposit";

function validForm() {
  return {
    depositName: "薛存单",
    bankAccountId: 1,
    principal: 170000,
    annualRate: 9,
    startDate: "2026-12-07",
    termMonths: 6,
    interestType: INTEREST_TYPE.PERIODIC,
    payFrequency: 1,
    payDay: 10
  };
}

describe("建单表单校验（纯函数）", () => {
  it("合法表单通过", () => {
    expect(validateAddForm(validForm())).toBeNull();
  });

  it("本金：0 / 负 / 3 位小数都拒绝", () => {
    expect(validateAddForm({ ...validForm(), principal: 0 })).toContain("本金");
    expect(validateAddForm({ ...validForm(), principal: -1 })).toContain(
      "本金"
    );
    expect(validateAddForm({ ...validForm(), principal: 1.005 })).toContain(
      "本金"
    );
    expect(validateAddForm({ ...validForm(), principal: 1.234 })).toContain(
      "本金"
    );
  });

  it("本金：合法两位小数不被浮点误差误拒（P1-1）", () => {
    expect(validateAddForm({ ...validForm(), principal: 19.99 })).toBeNull();
    expect(validateAddForm({ ...validForm(), principal: 0.07 })).toBeNull();
    expect(validateAddForm({ ...validForm(), principal: 19999.99 })).toBeNull();
  });

  it("利率：0 / >100 拒绝", () => {
    expect(validateAddForm({ ...validForm(), annualRate: 0 })).toContain(
      "利率"
    );
    expect(validateAddForm({ ...validForm(), annualRate: 101 })).toContain(
      "利率"
    );
  });

  it("期限：0 / 361 拒绝", () => {
    expect(validateAddForm({ ...validForm(), termMonths: 0 })).toContain(
      "期限"
    );
    expect(validateAddForm({ ...validForm(), termMonths: 361 })).toContain(
      "期限"
    );
  });

  it("按期付息缺频率或缺付息日拒绝；付息日 0/32 拒绝", () => {
    expect(
      validateAddForm({ ...validForm(), payFrequency: undefined })
    ).toContain("频率");
    expect(validateAddForm({ ...validForm(), payDay: undefined })).toContain(
      "付息日"
    );
    expect(validateAddForm({ ...validForm(), payDay: 0 })).toContain("付息日");
    expect(validateAddForm({ ...validForm(), payDay: 32 })).toContain("付息日");
  });

  it("到期一次还本付息无需频率/付息日", () => {
    expect(
      validateAddForm({
        ...validForm(),
        interestType: INTEREST_TYPE.MATURITY,
        payFrequency: undefined,
        payDay: undefined
      })
    ).toBeNull();
  });

  it("银行卡必填", () => {
    expect(
      validateAddForm({ ...validForm(), bankAccountId: undefined })
    ).toContain("银行卡");
  });
});
