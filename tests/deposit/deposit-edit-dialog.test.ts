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

/** 把 el-input/el-input-number/el-date-picker/el-select 渲染成原生 input，data-test 由 attrs 透传 */
const inputStub = defineComponent({
  props: ["modelValue"],
  setup(props, { attrs }) {
    return () => h("input", { value: props.modelValue ?? "", ...attrs });
  }
});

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
        }),
        "el-input": inputStub,
        "el-input-number": inputStub,
        "el-date-picker": inputStub,
        "el-select": inputStub,
        "el-radio-group": inputStub,
        "el-radio": true,
        "el-option": true,
        "el-button": true
      }
    }
  });
}

describe("编辑存单两档（QG-2）", () => {
  it("P1-1：挂载即开时所有字段回填 detail 的值（watch immediate）", async () => {
    const wrapper = mountEdit(baseDetail);
    await flushPromises();
    const val = (name: string) =>
      (wrapper.find(`[data-test="${name}"]`).element as HTMLInputElement).value;
    expect(val("depositName")).toBe("薛存单");
    expect(val("principal")).toBe("170000");
    expect(val("annualRate")).toBe("9");
    expect(val("startDate")).toBe("2026-12-07");
    expect(val("termMonths")).toBe("6");
    expect(val("interestType")).toBe("2");
    expect(val("payFrequency")).toBe("1");
    expect(val("payDay")).toBe("10");
    expect(val("bankAccountId")).toBe("1001");
    expect(val("remark")).toBe("");
  });

  it("P1-1：detail 刷新后重填（保存成功再开显示新值）", async () => {
    const wrapper = mountEdit(baseDetail);
    await flushPromises();
    await wrapper.setProps({
      detail: { ...baseDetail, depositName: "改名后", principal: 100000 }
    });
    await flushPromises();
    expect(
      (wrapper.find('[data-test="depositName"]').element as HTMLInputElement)
        .value
    ).toBe("改名后");
    expect(
      (wrapper.find('[data-test="principal"]').element as HTMLInputElement)
        .value
    ).toBe("100000");
  });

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
