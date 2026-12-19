import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises } from "@vue/test-utils";

const api = vi.hoisted(() => ({ previewSchedule: vi.fn() }));

vi.mock("@/api/fortune/deposit", async importOriginal => {
  const actual = await importOriginal<typeof import("@/api/fortune/deposit")>();
  return { ...actual, previewSchedule: api.previewSchedule };
});
vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));

import { useSchedulePreview } from "@/views/fortune/deposit/utils/schedule-preview";

const golden = {
  maturityDate: "2027-06-07",
  installmentCount: 6,
  totalInterest: 7629.04,
  installments: [
    {
      seq: 1,
      periodStart: "2026-12-07",
      dueDate: "2027-01-10",
      days: 34,
      interestAmount: 1425.21,
      principalAmount: 0
    },
    {
      seq: 2,
      periodStart: "2027-01-10",
      dueDate: "2027-02-10",
      days: 31,
      interestAmount: 1299.45,
      principalAmount: 0
    },
    {
      seq: 3,
      periodStart: "2027-02-10",
      dueDate: "2027-03-10",
      days: 28,
      interestAmount: 1173.7,
      principalAmount: 0
    },
    {
      seq: 4,
      periodStart: "2027-03-10",
      dueDate: "2027-04-10",
      days: 31,
      interestAmount: 1299.45,
      principalAmount: 0
    },
    {
      seq: 5,
      periodStart: "2027-04-10",
      dueDate: "2027-05-10",
      days: 30,
      interestAmount: 1257.53,
      principalAmount: 0
    },
    {
      seq: 6,
      periodStart: "2027-05-10",
      dueDate: "2027-06-07",
      days: 28,
      interestAmount: 1173.7,
      principalAmount: 170000
    }
  ]
};

const complete = {
  bookId: 1,
  principal: 170000,
  annualRate: 9,
  startDate: "2026-12-07",
  termMonths: 6,
  interestType: 2,
  payFrequency: 1,
  payDay: 10
};

beforeEach(() => vi.clearAllMocks());

describe("派息计划预览 composable（P0-2）", () => {
  it("必填齐全：调 preview，golden 数字进 preview ref", async () => {
    api.previewSchedule.mockResolvedValue({ data: golden });
    const h = useSchedulePreview();
    h.update(complete, true);
    await h.flush();
    expect(api.previewSchedule).toHaveBeenCalledWith(
      expect.objectContaining(complete)
    );
    expect(h.preview.value?.installmentCount).toBe(6);
    expect(h.preview.value?.totalInterest).toBe(7629.04);
    expect(h.preview.value?.installments[0].interestAmount).toBe(1425.21);
  });

  it("字段缺失/校验不过：不请求、清空旧预览", async () => {
    api.previewSchedule.mockResolvedValue({ data: golden });
    const h = useSchedulePreview();
    h.update(complete, true);
    await h.flush();
    h.update({ ...complete, principal: undefined } as any, false);
    await h.flush();
    expect(api.previewSchedule).toHaveBeenCalledTimes(1);
    expect(h.preview.value).toBeNull();
  });

  it("乱序响应：只采纳最后一次序号的响应", async () => {
    let resolveFirst!: (v: unknown) => void;
    let resolveSecond!: (v: unknown) => void;
    api.previewSchedule
      .mockImplementationOnce(() => new Promise(r => (resolveFirst = r)))
      .mockImplementationOnce(() => new Promise(r => (resolveSecond = r)));

    const h = useSchedulePreview();
    h.update(complete, true);
    void h.flush(); // 不 await：mock promise 尚未 resolve
    await flushPromises();
    h.update({ ...complete, principal: 200000 }, true);
    void h.flush();
    await flushPromises();

    // 旧响应（序号1）后返回，但请求已到序号2 → 丢弃
    resolveFirst({ data: { ...golden, totalInterest: 1 } });
    await flushPromises();
    expect(h.preview.value?.totalInterest).not.toBe(1);

    // 新响应（序号2）返回 → 采纳
    resolveSecond({ data: { ...golden, totalInterest: 7629.04 } });
    await flushPromises();
    expect(h.preview.value?.totalInterest).toBe(7629.04);
  });
});
