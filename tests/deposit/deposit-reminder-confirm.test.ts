import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { describe, expect, it, vi } from "vitest";

const hook = vi.hoisted(() => ({
  refresh: vi.fn(async () => {}),
  reminders: [] as any[]
}));

vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));
vi.mock("@/views/fortune/deposit/utils/hook", async importOriginal => {
  const actual =
    await importOriginal<typeof import("@/views/fortune/deposit/utils/hook")>();
  return {
    ...actual,
    formatMoney: (v: number) => Number(v || 0).toFixed(2),
    useDepositListHook: () => ({
      loading: { value: false },
      rows: { value: [] },
      reminders: { value: hook.reminders },
      searchForm: { bookId: 901 },
      initBooks: vi.fn(async () => {}),
      refresh: hook.refresh,
      onSearch: vi.fn(),
      handleSizeChange: vi.fn(),
      handleCurrentChange: vi.fn(),
      exportHuman: vi.fn(),
      exportMachine: vi.fn()
    })
  };
});
// ElMessageBox 不应再被提醒条确认使用（保留其余导出避免指令/组件缺失）
vi.mock("element-plus", async importOriginal => {
  const actual = await importOriginal<typeof import("element-plus")>();
  return { ...actual, ElMessageBox: { confirm: vi.fn() } };
});

import { ElMessageBox } from "element-plus";
import DepositIndex from "@/views/fortune/deposit/index.vue";
import DepositConfirmDialog from "@/views/fortune/deposit/deposit-confirm-dialog.vue";

function mountIndex() {
  return mount(DepositIndex, {
    global: {
      stubs: {
        PureTable: true,
        PureTableBar: true,
        "el-alert": defineComponent({
          setup(_, { slots }) {
            return () => h("div", [slots.title?.(), slots.default?.()]);
          }
        }),
        "el-button": defineComponent({
          emits: ["click"],
          setup(_, { slots, attrs, emit }) {
            return () =>
              h(
                "button",
                { ...attrs, onClick: () => emit("click") },
                slots.default?.()
              );
          }
        }),
        DepositAdd: true,
        DepositDetail: true,
        "el-dialog": true,
        "el-form": true,
        "el-input": true,
        "el-select": true,
        "el-date-picker": true,
        "el-table": true,
        "el-table-column": true,
        "el-form-item": true,
        "el-pagination": true,
        "el-icon": true,
        IconifyIconOnline: true
      }
    }
  });
}

describe("列表提醒条确认到账（P1-2）", () => {
  it("点提醒条【确认到账】→ 挂出公用确认弹窗，不走 ElMessageBox", async () => {
    hook.reminders = [
      {
        depositId: 2,
        installmentId: 7,
        depositName: "薛存单",
        reminderTypeDesc: "利息到账",
        interestAmount: 1425.21,
        principalAmount: 0,
        earlyDays: 3,
        overdueDays: 0,
        text: "薛存单本期利息到了"
      }
    ];
    const wrapper = mountIndex();
    await flushPromises();
    const btn = wrapper
      .findAll("button")
      .find(b => b.text().includes("确认到账"))!;
    await btn.trigger("click");
    await flushPromises();
    expect(ElMessageBox.confirm).not.toHaveBeenCalled();
    expect(wrapper.findComponent(DepositConfirmDialog).exists()).toBe(true);
  });
});
