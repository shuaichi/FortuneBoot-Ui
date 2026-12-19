import { afterEach, describe, expect, it, vi } from "vitest";

const { request, download } = vi.hoisted(() => ({
  request: vi.fn(),
  download: vi.fn()
}));

vi.mock("@/utils/http", () => ({
  http: {
    request,
    download
  }
}));

import {
  addDeposit,
  addExtraInterest,
  confirmInstallment,
  DEPOSIT_STATUS,
  earlyWithdraw,
  exportDepositHuman,
  exportDepositMachine,
  getDepositDetail,
  getDepositPage,
  getDepositReminders,
  INTEREST_TYPE,
  modifyDeposit,
  PAY_FREQUENCY,
  previewEarlyWithdraw,
  removeExtraInterest,
  removeInstallmentConfirm,
  REMINDER_TYPE,
  voidDeposit
} from "@/api/fortune/deposit";

afterEach(() => {
  request.mockReset();
  download.mockReset();
});

describe("存单 API HTTP 契约", () => {
  it("建单 POST /fortune/deposit/add", async () => {
    const cmd = {
      bookId: 1,
      requestId: "uuid-1",
      depositName: "薛存单",
      bankAccountId: 1,
      principal: 170000,
      annualRate: 9,
      startDate: "2026-12-07",
      termMonths: 6,
      interestType: INTEREST_TYPE.PERIODIC,
      payFrequency: PAY_FREQUENCY.MONTHLY,
      payDay: 10
    };
    await addDeposit(cmd);
    expect(request).toHaveBeenCalledWith("post", "/fortune/deposit/add", {
      data: cmd
    });
  });

  it("列表 GET 带 bookId/status/分页", async () => {
    await getDepositPage({
      bookId: 1,
      status: DEPOSIT_STATUS.ACTIVE,
      pageNum: 1,
      pageSize: 20
    });
    expect(request).toHaveBeenCalledWith("get", "/fortune/deposit/getPage", {
      params: {
        bookId: 1,
        status: DEPOSIT_STATUS.ACTIVE,
        pageNum: 1,
        pageSize: 20
      }
    });
  });

  it("详情 GET 两段路径 bookId/depositId（缺一即 33001）", async () => {
    await getDepositDetail(901, 1);
    expect(request).toHaveBeenCalledWith("get", "/fortune/deposit/901/1");
  });

  it("确认到账/额外利息/作废均 POST 且带 bookId", async () => {
    await confirmInstallment({ bookId: 1, depositId: 2, installmentId: 3 });
    await voidDeposit({ bookId: 1, depositId: 2 });
    expect(request).toHaveBeenNthCalledWith(
      1,
      "post",
      "/fortune/deposit/confirmInstallment",
      {
        data: { bookId: 1, depositId: 2, installmentId: 3 }
      }
    );
    expect(request).toHaveBeenNthCalledWith(
      2,
      "post",
      "/fortune/deposit/void",
      {
        data: { bookId: 1, depositId: 2 }
      }
    );
  });

  it("提前支取试算与确认共用同参，两个路径不同", async () => {
    const cmd = { bookId: 1, depositId: 2, recoverPaidInterest: true };
    await previewEarlyWithdraw(cmd);
    await earlyWithdraw(cmd);
    expect(request).toHaveBeenNthCalledWith(
      1,
      "post",
      "/fortune/deposit/previewEarlyWithdraw",
      { data: cmd }
    );
    expect(request).toHaveBeenNthCalledWith(
      2,
      "post",
      "/fortune/deposit/earlyWithdraw",
      { data: cmd }
    );
  });

  it("提醒 GET /fortune/deposit/reminders", async () => {
    await getDepositReminders(1);
    expect(request).toHaveBeenCalledWith("get", "/fortune/deposit/reminders", {
      params: { bookId: 1 }
    });
  });

  it("双轨导出：Excel 走 download，JSON 走 download 且文件名 deposits.json", async () => {
    exportDepositHuman(1);
    exportDepositMachine(1);
    expect(download).toHaveBeenNthCalledWith(
      1,
      "/fortune/deposit/exportHuman",
      "存单.xlsx",
      {
        params: { bookId: 1 }
      }
    );
    expect(download).toHaveBeenNthCalledWith(
      2,
      "/fortune/deposit/exportMachine",
      "deposits.json",
      {
        params: { bookId: 1 }
      }
    );
  });

  it("枚举常量覆盖后端定义（禁裸写数字）", () => {
    expect(DEPOSIT_STATUS).toEqual({
      ACTIVE: 1,
      MATURED: 2,
      EARLY_WITHDRAWN: 3
    });
    expect(INTEREST_TYPE).toEqual({ MATURITY: 1, PERIODIC: 2 });
    expect(PAY_FREQUENCY).toEqual({ MONTHLY: 1, QUARTERLY: 2, YEARLY: 3 });
    expect(REMINDER_TYPE).toEqual({ INTEREST: 1, FINAL: 2, ONE_TIME: 3 });
  });

  it("编辑存单 POST /fortune/deposit/modify", async () => {
    const cmd = {
      bookId: 1,
      depositId: 2,
      depositName: "改名",
      bankAccountId: 1,
      principal: 170000,
      annualRate: 9,
      startDate: "2026-12-07",
      termMonths: 6,
      interestType: 2,
      payFrequency: 1,
      payDay: 10
    };
    await modifyDeposit(cmd);
    expect(request).toHaveBeenCalledWith("post", "/fortune/deposit/modify", {
      data: cmd
    });
  });

  it("删除期次确认与删除额外利息走各自 POST 路径", async () => {
    await removeInstallmentConfirm({
      bookId: 1,
      depositId: 2,
      installmentId: 3
    });
    expect(request).toHaveBeenCalledWith(
      "post",
      "/fortune/deposit/removeInstallmentConfirm",
      { data: { bookId: 1, depositId: 2, installmentId: 3 } }
    );
    await removeExtraInterest({ bookId: 1, depositId: 2, extraId: 9 });
    expect(request).toHaveBeenCalledWith(
      "post",
      "/fortune/deposit/removeExtraInterest",
      {
        data: { bookId: 1, depositId: 2, extraId: 9 }
      }
    );
  });

  it("额外利息走 multipart（data JSON + files）", async () => {
    const fd = new FormData();
    fd.append(
      "data",
      JSON.stringify({ bookId: 1, depositId: 2, amount: 1700 })
    );
    await addExtraInterest(fd);
    expect(request).toHaveBeenCalledWith(
      "post",
      "/fortune/deposit/addExtraInterest",
      {
        data: fd,
        headers: { "Content-Type": "multipart/form-data" }
      }
    );
  });
});
