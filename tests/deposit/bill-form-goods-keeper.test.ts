import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, onMounted } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const goodsKeeper = vi.hoisted(() => ({ getGoodsKeeperOptions: vi.fn() }));

vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));
vi.mock("@/api/fortune/group", () => ({
  getEnableGroupList: vi.fn(async () => ({ data: [{ groupId: 1 }] }))
}));
vi.mock("@/api/fortune/book", () => ({
  getEnableBookList: vi.fn(async () => ({
    data: [{ bookId: 2, bookName: "默认账本" }]
  })),
  getBookById: vi.fn(async () => ({ data: {} }))
}));
vi.mock("@/api/fortune/account", () => ({
  getEnableAccountList: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/api/fortune/category", () => ({
  getEnableCategoryList: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/api/fortune/payee", () => ({
  getEnablePayeeList: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/api/fortune/tag", () => ({
  getEnableTagList: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/api/fortune/member", () => ({
  getEnableMemberList: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/api/fortune/file", () => ({
  getFileByBillId: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/api/fortune/finance-order", () => ({
  getUsingFinanceOrderApi: vi.fn(async () => ({ data: [] }))
}));
vi.mock("@/api/fortune/finance-order-v2", () => ({
  FinanceOrderV2Error: class extends Error {},
  addOrderEntryV2: vi.fn(async () => ({})),
  modifyOrderEntryV2: vi.fn(async () => ({})),
  getFinanceOrderOptionsV2: vi.fn(async () => ({ rows: [], total: 0 })),
  isOrderVersionConflict: () => false
}));
vi.mock("@/api/fortune/bill", () => ({
  addBillApi: vi.fn(async () => ({ code: 0 })),
  modifyBillApi: vi.fn(async () => ({ code: 0 }))
}));
vi.mock("@/api/fortune/goods-keeper", () => ({
  getGoodsKeeperOptions: goodsKeeper.getGoodsKeeperOptions
}));

import BillForm from "@/views/fortune/bill/bill-form.vue";

const FormStub = defineComponent({
  name: "ElForm",
  setup(_, { expose }) {
    expose({ validate: async () => true, resetFields: () => undefined });
    return () => h("form");
  }
});
const DialogStub = defineComponent({
  name: "VDialog",
  setup(_, { attrs, slots }) {
    onMounted(() => (attrs.onOpened as (() => void) | undefined)?.());
    return () => h("div", slots.default?.());
  }
});
const ColStub = defineComponent({
  name: "ReCol",
  setup(_, { slots }) {
    return () => h("div", slots.default?.());
  }
});
// el-form-item stub 渲染 label，便于断言「关联归物」表单项是否出现
const FormItemStub = defineComponent({
  props: ["label"],
  setup(props, { slots }) {
    return () => h("div", { "data-label": props.label }, slots.default?.());
  }
});

function mountForm(type: "add" | "edit" = "add") {
  return mount(BillForm, {
    props: {
      type,
      modelValue: true,
      groupId: 1,
      bookId: 2,
      ...(type === "edit"
        ? { row: { billId: 1, billType: 1, amount: 100 } as any }
        : {})
    },
    global: {
      stubs: {
        "el-form": FormStub,
        "v-dialog": DialogStub,
        "re-col": ColStub,
        "el-form-item": FormItemStub,
        "el-row": true,
        "el-col": true,
        "el-button": true,
        "el-select": true,
        "el-option": true,
        "el-input": true,
        "el-input-number": true,
        "el-tree-select": true,
        "el-date-picker": true,
        "el-switch": true,
        "el-upload": true,
        "el-tooltip": true,
        "el-icon": true,
        IconifyIconOnline: true,
        QuestionFilled: true,
        Plus: true
      }
    }
  });
}

describe("关联归物临时关闭（P1-3）", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    goodsKeeper.getGoodsKeeperOptions.mockResolvedValue({ data: [] });
  });
  afterEach(() => vi.clearAllMocks());

  it("新增账单弹窗：不调用 getGoodsKeeperOptions、关联归物表单项不渲染", async () => {
    const wrapper = mountForm("add");
    await flushPromises();
    expect(goodsKeeper.getGoodsKeeperOptions).not.toHaveBeenCalled();
    expect(wrapper.find('[data-label="关联归物"]').exists()).toBe(false);
  });

  it("编辑账单弹窗：同样不调用、不渲染", async () => {
    const wrapper = mountForm("edit");
    await flushPromises();
    expect(goodsKeeper.getGoodsKeeperOptions).not.toHaveBeenCalled();
    expect(wrapper.find('[data-label="关联归物"]').exists()).toBe(false);
  });
});
