import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { describe, expect, it, vi } from "vitest";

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
vi.mock("element-plus", () => ({
  ElMessageBox: { confirm: vi.fn().mockResolvedValue(true) }
}));
// el-dialog 渲染为普通 div，且**不转发 open 事件**，模拟真实 v-if 挂载即打开的场景
vi.mock("element-plus/es/components/dialog", () => ({}));

import DepositEarlyWithdraw from "@/views/fortune/deposit/deposit-early-withdraw.vue";

describe("DepositEarlyWithdraw 弹窗 v-if 挂载即打开路径（P0-1）", () => {
  it("modelValue=true 挂载时自动试算并渲染 golden 数字", async () => {
    api.preview.mockResolvedValue({
      data: {
        heldDays: 28,
        plannedTotalInterest: 3000,
        demandInterest: 26.85,
        lossInterest: 2973.13,
        paidInterest: 164.38,
        recoverAmount: 137.53,
        actualReceipt: 99862.47
      }
    });

    // 全局注册 el-* 存根，避免 Element Plus 未注册组件告警；el-dialog 不 emit open
    const wrapper = mount(DepositEarlyWithdraw, {
      props: { bookId: 1, depositId: 2, modelValue: true },
      global: {
        stubs: {
          "el-dialog": defineComponent({
            name: "ElDialog",
            props: ["modelValue", "title", "width"],
            setup(_, { slots }) {
              return () => h("div", slots.default?.());
            }
          }),
          "el-alert": true,
          "el-descriptions": defineComponent({
            setup(_, { slots }) {
              return () => h("div", slots.default?.());
            }
          }),
          "el-descriptions-item": defineComponent({
            setup(_, { slots }) {
              return () => h("span", slots.default?.());
            }
          }),
          "el-checkbox": defineComponent({
            props: ["modelValue"],
            setup(_, { slots }) {
              return () => h("label", slots.default?.());
            }
          }),
          "el-button": true
        }
      }
    });
    await flushPromises();

    expect(api.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        bookId: 1,
        depositId: 2,
        recoverPaidInterest: true
      })
    );
    const text = wrapper.text();
    expect(text).toContain("2973.13");
    expect(text).toContain("99862.47");
    expect(text).toContain("26.85");
  });
});
