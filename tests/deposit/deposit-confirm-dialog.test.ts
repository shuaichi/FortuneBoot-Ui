import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ confirmInstallment: vi.fn() }));

vi.mock("@/utils/http", () => ({
  http: { request: vi.fn(), download: vi.fn() }
}));
vi.mock("@/utils/message", () => ({ message: vi.fn() }));
vi.mock("@/api/fortune/deposit", async importOriginal => {
  const actual = await importOriginal<typeof import("@/api/fortune/deposit")>();
  return { ...actual, confirmInstallment: api.confirmInstallment };
});

import DepositConfirmDialog from "@/views/fortune/deposit/deposit-confirm-dialog.vue";

const row = {
  installmentId: 7,
  seq: 1,
  interestAmount: 1425.21,
  principalAmount: 0
};

function mountDialog() {
  return mount(DepositConfirmDialog, {
    props: { modelValue: true, bookId: 901, depositId: 2, row },
    global: {
      stubs: {
        "el-dialog": defineComponent({
          props: ["modelValue", "title", "width"],
          setup(_, { slots }) {
            return () => h("div", [slots.default?.(), slots.footer?.()]);
          }
        }),
        "el-form": defineComponent({
          setup(_, { slots }) {
            return () => h("div", slots.default?.());
          }
        }),
        "el-form-item": defineComponent({
          setup(_, { slots }) {
            return () => h("div", slots.default?.());
          }
        }),
        "el-date-picker": defineComponent({
          props: ["modelValue"],
          emits: ["update:modelValue"],
          setup(props, { attrs }) {
            return () =>
              h("input", {
                "data-test": "confirmDate",
                value: props.modelValue,
                ...attrs,
                onInput: (e: any) => emitValue(e, attrs)
              });
          }
        }),
        "el-button": defineComponent({
          props: ["type"],
          emits: ["click"],
          setup(_, { slots, attrs, emit }) {
            return () =>
              h(
                "button",
                { ...attrs, onClick: () => emit("click") },
                slots.default?.()
              );
          }
        })
      }
    }
  });
}

function emitValue(_e: any, _attrs: any) {
  /* 组件测试不模拟输入，仅断言默认值与提交参数 */
}

describe("公用确认到账弹窗（P1-2）", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.confirmInstallment.mockResolvedValue({ data: {} });
  });

  it("打开时 confirmDate 默认是 YYYY-MM-DD HH:mm:ss（无 T）", async () => {
    const wrapper = mountDialog();
    await flushPromises();
    const input = wrapper.find('[data-test="confirmDate"]');
    expect(input.exists()).toBe(true);
    expect((input.element as HTMLInputElement).value).toMatch(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
    );
  });

  it("点确定：调 confirmInstallment 带 confirmDate，并 emit confirmed", async () => {
    const wrapper = mountDialog();
    await flushPromises();
    const date = (
      wrapper.find('[data-test="confirmDate"]').element as HTMLInputElement
    ).value;
    const buttons = wrapper.findAll("button");
    const confirmBtn = buttons.find(b => b.text().includes("确认到账"))!;
    await confirmBtn.trigger("click");
    await flushPromises();
    expect(api.confirmInstallment).toHaveBeenCalledWith({
      bookId: 901,
      depositId: 2,
      installmentId: 7,
      confirmDate: date
    });
    expect(wrapper.emitted("confirmed")).toBeTruthy();
  });
});
