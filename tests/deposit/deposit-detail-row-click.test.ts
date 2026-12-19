import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import dayjs from "dayjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const msg = vi.hoisted(() => ({ message: vi.fn() }));

vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));
vi.mock("@/utils/message", () => ({ message: msg.message }));
vi.mock("@/api/fortune/account", () => ({
  getEnableAccountList: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/api/fortune/group", () => ({
  getDefaultGroupId: vi.fn(async () => ({ data: 900 }))
}));
vi.mock("@/api/fortune/deposit", async importOriginal => {
  const actual = await importOriginal<typeof import("@/api/fortune/deposit")>();
  return {
    ...actual,
    getDepositDetail: vi.fn(async () => ({ data: null }))
  };
});

import DepositDetail from "@/views/fortune/deposit/deposit-detail.vue";

const today = dayjs();
const detail = {
  depositId: 1,
  depositName: "薛存单",
  status: 1,
  statusDesc: "存续中",
  principal: 170000,
  annualRate: 9,
  startDate: "2026-12-07",
  termMonths: 6,
  interestType: 2,
  payFrequency: 1,
  payDay: 10,
  bankAccountId: 1001,
  remainingInstallmentCount: 6,
  receivedInterest: 1425.21,
  installments: [
    {
      installmentId: 11,
      seq: 1,
      status: 2, // CONFIRMED
      dueDate: today.format("YYYY-MM-DD"),
      interestAmount: 1425.21,
      principalAmount: 0,
      interestBillId: 101,
      bill: { billId: 101, title: "存单利息-薛存单-第1期" }
    },
    {
      installmentId: 12,
      seq: 2,
      status: 1, // PENDING，到窗口
      dueDate: today.format("YYYY-MM-DD"),
      interestAmount: 1299.45,
      principalAmount: 0
    },
    {
      installmentId: 13,
      seq: 3,
      status: 1, // PENDING，未到窗口
      dueDate: today.add(30, "day").format("YYYY-MM-DD"),
      interestAmount: 1100,
      principalAmount: 0
    }
  ],
  extras: []
};

/** el-table stub：把每行渲染成可点击 div，点击时 emit row-click(row) */
const ElTableStub = defineComponent({
  props: ["data"],
  emits: ["row-click"],
  setup(props, { emit, attrs }) {
    return () =>
      h(
        "div",
        { ...attrs, "data-test": "table" },
        (props.data as any[]).map((row, i) =>
          h("div", {
            "data-test": `row-${i}`,
            onClick: () => emit("row-click", row)
          })
        )
      );
  }
});

function mountDetail() {
  return mount(DepositDetail, {
    props: { bookId: 901, depositId: 1, modelValue: true, initial: detail },
    global: {
      stubs: {
        "el-drawer": defineComponent({
          props: ["modelValue"],
          setup(_, { slots }) {
            return () => h("div", slots.default?.());
          }
        }),
        "el-table": ElTableStub,
        "el-table-column": true,
        "el-alert": true,
        "el-descriptions": true,
        "el-descriptions-item": true,
        "el-button": true,
        "el-dialog": true,
        "el-form": true,
        "el-form-item": true,
        "el-input": true,
        "el-input-number": true,
        "el-select": true,
        "el-date-picker": true,
        "el-radio-group": true,
        "el-radio": true,
        "el-tag": true,
        "el-upload": true,
        "el-progress": true,
        DepositConfirmDialog: defineComponent({
          props: ["modelValue"],
          setup(_, { attrs }) {
            return () => h("div", { "data-test": "confirm-dialog", ...attrs });
          }
        }),
        BillForm: defineComponent({
          props: ["modelValue"],
          setup(_, { attrs }) {
            return () => h("div", { "data-test": "bill-form", ...attrs });
          }
        }),
        DepositEdit: true,
        EarlyWithdraw: true
      }
    }
  });
}

describe("付息计划整行点击按状态分流（P1-1）", () => {
  beforeEach(() => vi.clearAllMocks());

  it("已确认期次整行点击 → 编辑弹窗可见、确认弹窗不可见", async () => {
    const wrapper = mountDetail();
    await flushPromises();
    await wrapper.find('[data-test="row-0"]').trigger("click");
    await flushPromises();
    expect(wrapper.find('[data-test="bill-form"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="confirm-dialog"]').exists()).toBe(false);
  });

  it("未确认且到窗口的期次整行点击 → 确认弹窗可见、编辑弹窗不可见", async () => {
    const wrapper = mountDetail();
    await flushPromises();
    await wrapper.find('[data-test="row-1"]').trigger("click");
    await flushPromises();
    expect(wrapper.find('[data-test="confirm-dialog"]').exists()).toBe(true);
    expect(wrapper.find('[data-test="bill-form"]').exists()).toBe(false);
  });

  it("未确认且未到窗口的期次整行点击 → 两弹窗都不可见，轻提示", async () => {
    const wrapper = mountDetail();
    await flushPromises();
    await wrapper.find('[data-test="row-2"]').trigger("click");
    await flushPromises();
    expect(wrapper.find('[data-test="confirm-dialog"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="bill-form"]').exists()).toBe(false);
    expect(msg.message).toHaveBeenCalledWith(
      expect.stringContaining("付息日前 7 天可确认"),
      expect.anything()
    );
  });
});
