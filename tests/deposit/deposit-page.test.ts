import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getDepositPage: vi.fn(),
  getDepositReminders: vi.fn(),
  confirmInstallment: vi.fn(),
  exportDepositHuman: vi.fn(),
  exportDepositMachine: vi.fn()
}));

vi.mock("@/api/fortune/deposit", async importOriginal => {
  const actual = await importOriginal<typeof import("@/api/fortune/deposit")>();
  return {
    ...actual,
    getDepositPage: api.getDepositPage,
    getDepositReminders: api.getDepositReminders,
    confirmInstallment: api.confirmInstallment,
    exportDepositHuman: api.exportDepositHuman,
    exportDepositMachine: api.exportDepositMachine
  };
});

vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));

vi.mock("@/api/fortune/book", () => ({
  getEnableBookList: vi.fn(async () => ({
    data: [{ bookId: 901, bookName: "默认账本" }]
  }))
}));
vi.mock("@/api/fortune/group", () => ({
  getDefaultGroupId: vi.fn(async () => ({ data: 900 }))
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));

import {
  formatMoney,
  statusTagType,
  useDepositListHook
} from "@/views/fortune/deposit/utils/hook";
import { DEPOSIT_STATUS } from "@/api/fortune/deposit";

const goldenList = {
  depositId: 1,
  depositName: "薛存单",
  status: 1,
  statusDesc: "存续中",
  principal: 170000,
  annualRate: 9,
  startDate: "2026-12-07",
  maturityDate: "2027-06-07",
  termMonths: 6,
  installmentCount: 6,
  totalInterest: 7629.04,
  receivedInterest: 0,
  remainingInstallmentCount: 6,
  nextDueDate: "2027-01-10"
};

const goldenReminder = {
  depositId: 1,
  depositName: "薛存单",
  installmentId: 11,
  reminderType: 1,
  reminderTypeDesc: "按期利息",
  dueDate: "2026-12-10",
  overdueDays: 8,
  interestAmount: 164.38,
  principalAmount: 0,
  totalAmount: 164.38,
  text: "薛存单存单本期利息 164.38 元到了，点一下确认"
};

beforeEach(() => {
  vi.clearAllMocks();
  api.getDepositPage.mockResolvedValue({
    data: { rows: [goldenList], total: 1 }
  });
  api.getDepositReminders.mockResolvedValue({ data: [goldenReminder] });
  api.confirmInstallment.mockResolvedValue({ data: {} });
});

describe("存单列表与提醒 hook", () => {
  it("金额两位小数 / 状态 tag 映射", () => {
    expect(formatMoney(7629.04)).toBe("7629.04");
    expect(formatMoney(0)).toBe("0.00");
    expect(formatMoney(null)).toBe("0.00");
    expect(statusTagType(DEPOSIT_STATUS.ACTIVE)).toBe("success");
    expect(statusTagType(DEPOSIT_STATUS.MATURED)).toBe("info");
    expect(statusTagType(DEPOSIT_STATUS.EARLY_WITHDRAWN)).toBe("warning");
  });

  it("初始化取默认账本，拉列表+提醒，状态筛选参数带 bookId", async () => {
    const hook = useDepositListHook();
    await hook.initBooks();
    expect(hook.searchForm.bookId).toBe(901);
    expect(hook.dataList.value).toHaveLength(1);
    expect(hook.dataList.value[0].depositName).toBe("薛存单");
    expect(hook.reminders.value[0].text).toBe(goldenReminder.text);
    expect(api.getDepositPage).toHaveBeenCalledWith(
      expect.objectContaining({ bookId: 901 })
    );
    expect(api.getDepositReminders).toHaveBeenCalledWith(901);

    hook.searchForm.status = DEPOSIT_STATUS.MATURED;
    await hook.refresh();
    expect(api.getDepositPage).toHaveBeenLastCalledWith(
      expect.objectContaining({ bookId: 901, status: DEPOSIT_STATUS.MATURED })
    );
  });

  it("确认到账传 bookId/depositId/installmentId，成功后刷新", async () => {
    const hook = useDepositListHook();
    await hook.initBooks();
    const ok = await hook.confirm({
      depositId: 1,
      installmentId: 11,
      bookId: 901
    });
    expect(ok).toBe(true);
    expect(api.confirmInstallment).toHaveBeenCalledWith({
      bookId: 901,
      depositId: 1,
      installmentId: 11
    });
    expect(api.getDepositPage).toHaveBeenCalledTimes(2); // init 拉一次 + confirm 成功后刷新一次
  });

  it("双轨导出都带当前 bookId", async () => {
    const hook = useDepositListHook();
    await hook.initBooks();
    hook.exportHuman();
    hook.exportMachine();
    expect(api.exportDepositHuman).toHaveBeenCalledWith(901);
    expect(api.exportDepositMachine).toHaveBeenCalledWith(901);
  });
});
