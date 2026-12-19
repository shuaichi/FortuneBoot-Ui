import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import ElementPlus from "element-plus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getEnableAccountList: vi.fn(),
  getDefaultGroupId: vi.fn(),
  previewSchedule: vi.fn()
}));

vi.mock("@/api/fortune/account", () => ({
  getEnableAccountList: api.getEnableAccountList
}));
vi.mock("@/api/fortune/group", () => ({
  getDefaultGroupId: api.getDefaultGroupId
}));
vi.mock("@/api/fortune/deposit", async importOriginal => {
  const actual = await importOriginal<typeof import("@/api/fortune/deposit")>();
  return { ...actual, previewSchedule: api.previewSchedule };
});
vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));
vi.mock("@/components/VDialog/VDialog.vue", () => ({
  default: defineComponent({
    name: "VDialog",
    props: ["modelValue", "title", "width"],
    setup(_, { slots }) {
      return () => h("div", slots.default?.());
    }
  })
}));

import DepositAdd from "@/views/fortune/deposit/deposit-add.vue";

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
    }
  ]
};

function mountAdd() {
  return mount(DepositAdd, {
    props: { bookId: 1, modelValue: true },
    global: { plugins: [ElementPlus] } // 真渲染，不 stub el-table
  });
}

describe("新建存单派息计划预览模板渲染（P1-1）", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getDefaultGroupId.mockResolvedValue({ data: 1 });
    api.getEnableAccountList.mockResolvedValue({
      data: [
        {
          accountId: 1,
          accountName: "测试银行卡",
          accountType: 1,
          canTransferOut: true
        }
      ]
    });
    api.previewSchedule.mockResolvedValue({ data: golden });
  });

  it("必填齐全：真渲染 DOM 含期数/总利息/到期日/明细行金额与区间", async () => {
    const wrapper = mountAdd();
    await flushPromises();
    // 通过暴露的 form 填必填项，触发 watch → 300ms 防抖 → preview API
    const form = (wrapper.vm as any).form;
    form.bankAccountId = 1;
    form.principal = 170000;
    form.annualRate = 9;
    form.startDate = "2026-12-07";
    form.termMonths = 6;
    await flushPromises();
    await new Promise(r => setTimeout(r, 350));
    await flushPromises();

    const html = wrapper.html();
    expect(html).toContain("共 6 期");
    expect(html).toContain("7629.04");
    expect(html).toContain("2027-06-07");
    expect(html).toContain("1425.21");
    expect(html).toContain("1299.45");
    expect(html).toContain("2026-12-07 ~ 2027-01-10");
  });

  it("空态：未填完时显示提示，不含派息计划预览块", async () => {
    const wrapper = mountAdd();
    await flushPromises();
    const html = wrapper.html();
    expect(html).not.toContain("派息计划预览");
    expect(html).toContain("填完必填项后显示派息计划");
  });
});
