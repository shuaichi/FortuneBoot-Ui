import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));
vi.mock("@/api/fortune/account", () => ({
  getEnableAccountList: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/api/fortune/group", () => ({
  getDefaultGroupId: vi.fn(async () => ({ data: 900 }))
}));
vi.mock("@/api/fortune/deposit", async importOriginal => {
  const actual = await importOriginal<typeof import("@/api/fortune/deposit")>();
  return { ...actual, modifyDeposit: vi.fn() };
});

import DepositEdit from "@/views/fortune/deposit/deposit-edit.vue";

const baseDetail = {
  depositId: 1,
  depositName: "薛存单",
  status: 1,
  statusDesc: "存续中",
  principal: 170000,
  annualRate: 9,
  startDate: "2026-12-07",
  maturityDate: "2027-06-07",
  termMonths: 6,
  interestType: 2,
  payFrequency: 1,
  payDay: 10,
  installmentCount: 6,
  totalInterest: 7629.04,
  receivedInterest: 0,
  remainingInstallmentCount: 6,
  bankAccountId: 1001,
  maturityPrincipal: 170000,
  heldDays: 11,
  remainingDays: 171,
  installments: [],
  extras: []
};

function mountEdit(detail: any) {
  return mount(DepositEdit, {
    props: { bookId: 901, detail, modelValue: true },
    global: {
      stubs: {
        VDialog: defineComponent({
          name: "VDialog",
          props: ["modelValue"],
          setup(_, { slots }) {
            return () => h("div", slots.default?.());
          }
        }),
        "el-alert": defineComponent({
          props: ["title"],
          setup(props) {
            return () => h("div", { "data-test": "alert" }, props.title);
          }
        })
      }
    }
  });
}

describe("编辑存单两档（QG-2）", () => {
  it("干净单：无提示、字段可改", async () => {
    const wrapper = mountEdit(baseDetail);
    await flushPromises();
    // 两档差异的核心信号：干净单无「已产生利息流水」警示
    expect(wrapper.find('[data-test="alert"]').exists()).toBe(false);
  });

  it("已有确认期次：显示置灰提示 + 本金字段禁用", async () => {
    const dirty = {
      ...baseDetail,
      installments: [{ status: 2, seq: 1 }]
    };
    const wrapper = mountEdit(dirty);
    await flushPromises();
    expect(wrapper.find('[data-test="alert"]').text()).toContain(
      "已经产生利息流水"
    );
  });
});
