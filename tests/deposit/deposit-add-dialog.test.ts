import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { describe, expect, it, vi } from "vitest";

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
      return () => h("div", { "data-test": "dialog" }, slots.default?.());
    }
  })
}));

import DepositAdd from "@/views/fortune/deposit/deposit-add.vue";

describe("DepositAdd 弹窗 v-if 挂载即打开路径（P0-1）", () => {
  it("modelValue=true 挂载时就加载银行卡，下拉显示测试银行卡、不含固定存款", async () => {
    api.getDefaultGroupId.mockResolvedValue({ data: 1 });
    api.getEnableAccountList.mockResolvedValue({
      data: [
        {
          accountId: 1,
          accountName: "测试银行卡",
          accountType: 1,
          canTransferOut: true,
          balance: 30000
        },
        {
          accountId: 2,
          accountName: "薛存单",
          accountType: 5,
          canTransferOut: true,
          balance: 170000
        }
      ]
    });

    const wrapper = mount(DepositAdd, {
      props: { bookId: 1, modelValue: true },
      global: {
        // 预览表在测试里不需要真实渲染（其插槽依赖 el-table 注入 row）
        stubs: { "el-table": true, "el-table-column": true }
      }
    });
    await flushPromises();

    expect(api.getDefaultGroupId).toHaveBeenCalled();
    expect(api.getEnableAccountList).toHaveBeenCalledWith(1);
    const html = wrapper.html();
    expect(html).toContain("测试银行卡");
    expect(html).not.toContain("薛存单");
  });
});
