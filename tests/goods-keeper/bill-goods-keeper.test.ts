import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, onMounted } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { formatMoneyByCurrency } from "@/utils/currency";
import BillForm from "@/views/fortune/bill/bill-form.vue";
import GoodsKeeperForm from "@/views/fortune/goods-keeper/goods-keeper-form.vue";
import GoodsKeeperIndex from "@/views/fortune/goods-keeper/index.vue";
import { addBillApi } from "@/api/fortune/bill";
import {
  getFortuneGoodsKeeperPage,
  getGoodsKeeperBills,
  getGoodsKeeperOptions,
  getGoodsKeeperStatistics
} from "@/api/fortune/goods-keeper";

vi.mock("@/utils/fortunePerm", () => ({
  canGroupActorRole: () => true
}));

vi.mock("@/api/fortune/group", () => ({
  getDefaultGroupId: vi.fn(async () => ({ data: 1 })),
  getEnableGroupList: vi.fn(async () => ({
    data: [{ groupId: 1, groupName: "家庭组", defaultBookId: 2, roleType: 1 }]
  }))
}));

vi.mock("@/api/fortune/book", () => ({
  getEnableBookList: vi.fn(async () => ({
    data: [
      {
        bookId: 2,
        bookName: "美元账本",
        defaultCurrency: "USD"
      }
    ]
  })),
  getBookById: vi.fn(async () => ({
    data: {
      bookId: 2,
      defaultCurrency: "USD",
      defaultExpenseAccountId: 11,
      defaultIncomeAccountId: 12,
      defaultTransferOutAccountId: 11,
      defaultTransferInAccountId: 12
    }
  }))
}));

vi.mock("@/api/fortune/account", () => ({
  getEnableAccountList: vi.fn(async () => ({
    data: [
      {
        accountId: 11,
        accountName: "招行储蓄卡",
        currencyCode: "USD",
        canExpense: true,
        canIncome: true,
        canTransferOut: true,
        canTransferIn: true
      },
      {
        accountId: 12,
        accountName: "工行卡",
        currencyCode: "USD",
        canExpense: true,
        canIncome: true,
        canTransferOut: true,
        canTransferIn: true
      }
    ]
  }))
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
vi.mock("@/api/fortune/finance-order-v2", () => ({
  FinanceOrderV2Error: class extends Error {},
  addOrderEntryV2: vi.fn(),
  modifyOrderEntryV2: vi.fn(),
  getFinanceOrderOptionsV2: vi.fn(async () => ({ rows: [], total: 0 })),
  isOrderVersionConflict: () => false
}));
vi.mock("@/api/fortune/bill", () => ({
  addBillApi: vi.fn(async () => ({ code: 0 })),
  modifyBillApi: vi.fn(async () => ({ code: 0 }))
}));
vi.mock("@/api/fortune/goods-keeper", () => ({
  getGoodsKeeperOptions: vi.fn(async () => ({
    data: [
      {
        goodsKeeperId: 501,
        goodsName: "Sony A7C2",
        status: 1,
        price: 1200,
        accumulatedCost: 300,
        netTotalCost: 1500
      }
    ]
  })),
  getFortuneGoodsKeeperPage: vi.fn(async () => ({
    data: {
      rows: [
        {
          goodsKeeperId: 501,
          bookId: 2,
          goodsName: "Sony A7C2",
          price: 1200,
          accumulatedCost: 300,
          netTotalCost: 1500,
          dailyAverageCost: 15,
          linkedBillCount: 2,
          hasLinkedIncome: true,
          status: 1,
          statusDesc: "在役",
          useByTimes: false
        }
      ],
      total: 1
    }
  })),
  getGoodsKeeperStatistics: vi.fn(async () => ({
    data: {
      allPrice: 1500,
      allDailyPrice: 15,
      activePrice: 1500,
      activeDailyPrice: 15
    }
  })),
  getGoodsKeeperBills: vi.fn(async () => ({
    data: {
      rows: [
        {
          billId: 9001,
          bookId: 2,
          title: "镜头UV镜配件",
          tradeTime: "2026-11-10 12:00:00",
          billType: 1,
          amount: 50,
          currencyCode: "USD",
          confirm: true
        }
      ],
      total: 1
    }
  })),
  getGoodsKeeperFilesApi: vi.fn(async () => ({ data: [] })),
  addGoodsKeeperApi: vi.fn(async () => ({})),
  modifyGoodsKeeperApi: vi.fn(async () => ({})),
  incrementGoodsKeeperUsageApi: vi.fn(async () => ({})),
  removeGoodsKeeperApi: vi.fn(async () => ({}))
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));

const FormStub = defineComponent({
  name: "ElForm",
  setup(_props, { slots, expose }) {
    expose({
      validate: async () => true,
      resetFields: () => undefined
    });
    return () => h("form", slots.default?.());
  }
});

const DialogStub = defineComponent({
  name: "VDialog",
  setup(_props, { attrs, slots }) {
    onMounted(() => (attrs.onOpened as (() => void) | undefined)?.());
    return () => h("div", slots.default?.());
  }
});

const PassthroughStub = defineComponent({
  setup(_props, { slots }) {
    return () => h("div", slots.default?.());
  }
});

describe("Module B: Bill–GoodsKeeper Link & Dynamic Multi-Currency Cost", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("formats multi-currency amounts cleanly without hardcoded RMB symbol", () => {
    expect(formatMoneyByCurrency(1234.5, "CNY")).toBe("¥1,234.50");
    expect(formatMoneyByCurrency(1500, "USD")).toBe("$1,500.00");
    expect(formatMoneyByCurrency(-50.25, "USD")).toBe("-$50.25");
    expect(formatMoneyByCurrency(88.8, "HKD", { showPlus: true })).toBe(
      "+HK$88.80"
    );
    expect(formatMoneyByCurrency(200, "EUR")).toBe("€200.00");
  });

  it("shows goodsKeeperId on ordinary EXPENSE/INCOME, clears on TRANSFER, and hides on order entry", async () => {
    const wrapper = mount(BillForm, {
      props: {
        type: "add",
        modelValue: true,
        groupId: 1,
        bookId: 2
      },
      global: {
        stubs: {
          "el-form": FormStub,
          "v-dialog": DialogStub,
          "re-col": PassthroughStub,
          "el-row": PassthroughStub,
          "el-col": PassthroughStub,
          "el-button": true,
          "el-form-item": PassthroughStub,
          "el-select": PassthroughStub,
          "el-option": PassthroughStub,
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
    await flushPromises();
    const vm = wrapper.vm as any;

    expect(vm.showGoodsKeeperField).toBe(true);
    expect(getGoodsKeeperOptions).toHaveBeenCalledWith(2);
    expect(vm.goodsKeeperOptions).toHaveLength(1);

    vm.formData.goodsKeeperId = 501;
    vm.formData.title = "购买镜头配件";
    vm.formData.tradeTime = "2026-11-12 09:30:00";
    vm.formData.accountId = 11;
    vm.formData.categoryAmountPair = [{ categoryId: 10, amount: 80 }];

    await vm.handleConfirm();
    await flushPromises();

    expect(addBillApi).toHaveBeenCalledTimes(1);
    const submittedFd = vi.mocked(addBillApi).mock.calls[0][0] as FormData;
    const payload = JSON.parse(await (submittedFd.get("data") as Blob).text());
    expect(payload.goodsKeeperId).toBe(501);

    // Switch to TRANSFER (billType = 3) -> goodsKeeperId must hide and clear
    await vm.handleBillTypeChange(3);
    await flushPromises();
    expect(vm.showGoodsKeeperField).toBe(false);
    expect(vm.formData.goodsKeeperId).toBeNull();

    // Order-linked context -> showGoodsKeeperField must be false
    const orderWrapper = mount(BillForm, {
      props: {
        type: "add",
        modelValue: true,
        groupId: 1,
        bookId: 2,
        contextOrderId: "888",
        contextBillType: 1,
        lockOrderContext: true
      },
      global: {
        stubs: {
          "el-form": FormStub,
          "v-dialog": DialogStub,
          "re-col": PassthroughStub,
          "el-row": PassthroughStub,
          "el-col": PassthroughStub,
          "el-button": true,
          "el-form-item": PassthroughStub,
          "el-select": PassthroughStub,
          "el-option": PassthroughStub,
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
    await flushPromises();
    expect((orderWrapper.vm as any).showGoodsKeeperField).toBe(false);
  });

  it("displays anti-double-counting warning when switching status to SOLD with soldPrice > 0 and hasLinkedIncome", async () => {
    const wrapper = mount(GoodsKeeperForm, {
      props: {
        type: "modify",
        modelValue: true,
        groupId: 1,
        bookId: 2,
        row: {
          goodsKeeperId: 501,
          bookId: 2,
          goodsName: "Sony A7C2",
          categoryId: 3,
          price: 1200,
          purchaseDate: "2026-01-01",
          status: 1,
          hasLinkedIncome: true
        }
      },
      global: {
        stubs: {
          VDialog: DialogStub,
          ReCol: PassthroughStub,
          IconifyIconOnline: true,
          ElForm: FormStub,
          ElRow: PassthroughStub,
          ElFormItem: PassthroughStub,
          ElSelect: PassthroughStub,
          ElOption: PassthroughStub,
          ElInput: true,
          ElInputNumber: true,
          ElDatePicker: true,
          ElTreeSelect: true,
          ElSwitch: true,
          ElUpload: true,
          ElIcon: true,
          ElAlert: defineComponent({
            props: ["title"],
            setup(props) {
              return () =>
                h("div", { class: "sold-alert-rendered" }, props.title);
            }
          })
        }
      }
    });
    await flushPromises();
    const vm = wrapper.vm as any;
    expect(vm.showSoldDoubleCountWarning).toBe(false);

    vm.formData.status = 3;
    vm.formData.soldPrice = 650;
    await flushPromises();

    expect(vm.showSoldDoubleCountWarning).toBe(true);
    expect(wrapper.find(".sold-alert-rendered").exists()).toBe(true);
    expect(wrapper.find(".sold-alert-rendered").text()).toContain("防双计提醒");
  });

  it("renders dynamic book currency in GoodsKeeper header and loads linked bills dialog", async () => {
    const wrapper = mount(GoodsKeeperIndex, {
      global: {
        stubs: {
          PureTableBar: defineComponent({
            props: ["title"],
            setup(props, { slots }) {
              return () =>
                h("div", [
                  h("div", { class: "bar-title" }, props.title),
                  slots.buttons?.(),
                  slots.default?.({ size: "default", dynamicColumns: [] })
                ]);
            }
          }),
          "pure-table": defineComponent({
            props: ["data"],
            setup(props, { slots }) {
              return () =>
                h(
                  "div",
                  (props.data || []).map((row: any) =>
                    h("div", { class: "table-row" }, slots.operation?.({ row }))
                  )
                );
            }
          }),
          "goods-keeper-form": true,
          "el-dialog": PassthroughStub,
          "el-form": PassthroughStub,
          "el-form-item": PassthroughStub,
          "el-select": PassthroughStub,
          "el-option": PassthroughStub,
          "el-input": true,
          "el-popconfirm": PassthroughStub,
          "el-button": defineComponent({
            setup(_, { slots, attrs }) {
              return () => h("button", attrs, slots.default?.());
            }
          })
        }
      }
    });
    await flushPromises();

    expect(getFortuneGoodsKeeperPage).toHaveBeenCalled();
    expect(getGoodsKeeperStatistics).toHaveBeenCalledWith(2);
    const barTitle = wrapper.find(".bar-title").text();
    expect(barTitle).toContain("$1,500.00");
    expect(barTitle).not.toContain("元");

    const buttons = wrapper.findAll("button");
    const billsBtn = buttons.find(btn => btn.text().includes("流水(2)"));
    expect(billsBtn).toBeDefined();
    await billsBtn!.trigger("click");
    await flushPromises();

    expect(getGoodsKeeperBills).toHaveBeenCalledWith(
      2,
      501,
      expect.objectContaining({ pageNum: 1, bookId: 2 })
    );
  });
});
