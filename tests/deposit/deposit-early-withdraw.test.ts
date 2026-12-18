import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  preview: vi.fn(),
  withdraw: vi.fn()
}));

vi.mock("@/api/fortune/deposit", async importOriginal => {
  const actual = await importOriginal<typeof import("@/api/fortune/deposit")>();
  return {
    ...actual,
    previewEarlyWithdraw: api.preview,
    earlyWithdraw: api.withdraw
  };
});
vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));

import { useEarlyWithdraw } from "@/views/fortune/deposit/utils/early-withdraw";

const previewGolden = {
  heldDays: 28,
  plannedTotalInterest: 3000,
  demandInterest: 26.85,
  lossInterest: 2973.13,
  paidInterest: 164.38,
  recoverAmount: 137.53,
  actualReceipt: 99862.47
};

beforeEach(() => {
  vi.clearAllMocks();
  api.preview.mockResolvedValue({ data: previewGolden });
  api.withdraw.mockResolvedValue({ data: {} });
});

describe("提前支取 hook（试算→确认）", () => {
  it("打开即试算，默认勾扣回，golden 数字进 preview", async () => {
    const hook = useEarlyWithdraw(1, 2);
    await hook.loadPreview();
    expect(api.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        bookId: 1,
        depositId: 2,
        recoverPaidInterest: true
      })
    );
    expect(hook.preview.value?.lossInterest).toBe(2973.13);
    expect(hook.preview.value?.actualReceipt).toBe(99862.47);
  });

  it("切换勾选重新试算，参数带 recoverPaidInterest=false", async () => {
    const hook = useEarlyWithdraw(1, 2);
    await hook.loadPreview();
    api.preview.mockResolvedValue({
      data: { ...previewGolden, recoverAmount: 0, actualReceipt: 100026.85 }
    });
    await hook.setRecover(false);
    expect(hook.recover.value).toBe(false);
    expect(api.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        bookId: 1,
        depositId: 2,
        recoverPaidInterest: false
      })
    );
    expect(hook.preview.value?.actualReceipt).toBe(100026.85);
  });

  it("确认调用 earlyWithdraw 同参，成功后返回 true", async () => {
    const hook = useEarlyWithdraw(1, 2);
    await hook.loadPreview();
    const ok = await hook.confirm();
    expect(ok).toBe(true);
    expect(api.withdraw).toHaveBeenCalledWith(
      expect.objectContaining({
        bookId: 1,
        depositId: 2,
        recoverPaidInterest: true
      })
    );
  });
});
