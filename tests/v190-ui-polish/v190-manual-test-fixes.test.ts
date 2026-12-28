import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import ElementPlus from "element-plus";
import {
  DEFAULT_FINANCE_COLOR_MODE,
  FINANCE_COLOR_PRESETS,
  FINANCE_COLOR_STORAGE_KEY,
  hexToRgba,
  initFinanceColorSystem,
  resetFinanceColorMode,
  setFinanceColorMode,
  useFinanceColor
} from "@/utils/financeColor";
import { DEPOSIT_PAY_FREQUENCY_OPTIONS } from "@/utils/depositContract";
import { useResponsiveForm } from "@/views/fortune/hooks/useResponsiveForm";
import FortuneSearchActions from "@/views/fortune/components/FortuneSearchActions.vue";

describe("FortuneBoot v1.9.0 Manual Testing Fixes Suite", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    resetFinanceColorMode();
  });

  describe("1. 四模式收支配色引擎（默认红收绿支 mode_a）", () => {
    it("defaults strictly to mode_a (红收绿支) and injects root CSS variables", () => {
      initFinanceColorSystem();
      const { financeColorMode, incomeColor, expenseColor } = useFinanceColor();

      expect(DEFAULT_FINANCE_COLOR_MODE).toBe("mode_a");
      expect(FINANCE_COLOR_PRESETS).toHaveLength(4);
      expect(financeColorMode.value).toBe("mode_a");
      expect(incomeColor.value).toBe("#C91F16");
      expect(expenseColor.value).toBe("#157330");
      expect(
        document.documentElement.style.getPropertyValue(
          "--fortune-income-color"
        )
      ).toBe("#C91F16");
      expect(
        document.documentElement.style.getPropertyValue(
          "--fortune-expense-color"
        )
      ).toBe("#157330");
    });

    it("switches reactively across all 4 modes (mode_a / mode_b / mode_c / mode_d) and persists to localStorage", () => {
      const { financeColorMode, incomeColor, expenseColor } = useFinanceColor();

      setFinanceColorMode("mode_b");
      expect(financeColorMode.value).toBe("mode_b");
      expect(incomeColor.value).toBe("#157330");
      expect(expenseColor.value).toBe("#C91F16");
      expect(window.localStorage.getItem(FINANCE_COLOR_STORAGE_KEY)).toBe(
        "mode_b"
      );

      setFinanceColorMode("mode_c");
      expect(incomeColor.value).toBe("#9A5200");
      expect(expenseColor.value).toBe("#0059D6");

      setFinanceColorMode("mode_d");
      expect(incomeColor.value).toBe("#0059D6");
      expect(expenseColor.value).toBe("#991B1B");

      // 非法输入自动回退至默认红收绿支 mode_a
      setFinanceColorMode("invalid_mode");
      expect(financeColorMode.value).toBe("mode_a");
      expect(incomeColor.value).toBe("#C91F16");
      expect(expenseColor.value).toBe("#157330");
    });

    it("converts hex colors to rgba strings for ECharts area gradients", () => {
      expect(hexToRgba("#C91F16", 0.48)).toBe("rgba(201, 31, 22, 0.48)");
      expect(hexToRgba("#157330", 0.02)).toBe("rgba(21, 115, 48, 0.02)");
    });
  });

  describe("2. 统一搜索操作控件 FortuneSearchActions 与 useResponsiveForm 联动", () => {
    it("hides expand button automatically when totalCount <= defaultCount and shows it when items overflow", () => {
      Object.defineProperty(window, "innerWidth", {
        writable: true,
        configurable: true,
        value: 1440
      });
      window.dispatchEvent(new Event("resize"));

      const shortForm = useResponsiveForm(2);
      expect(shortForm.defaultCount.value).toBe(3);
      expect(shortForm.canExpand.value).toBe(false);

      const longForm = useResponsiveForm(7);
      expect(longForm.canExpand.value).toBe(true);
      expect(longForm.isVisible(2)).toBe(true);
      expect(longForm.isVisible(3)).toBe(false);
    });

    it("emits search, reset, update:expanded and dispatches window resize for single-screen adaptive table sync", async () => {
      const resizeSpy = vi.spyOn(window, "dispatchEvent");
      const wrapper = mount(FortuneSearchActions, {
        global: {
          plugins: [ElementPlus]
        },
        props: {
          loading: false,
          expanded: false,
          showExpand: true
        }
      });

      const buttons = wrapper.findAll("button");
      expect(buttons).toHaveLength(3);
      expect(buttons[0].text()).toContain("搜索");
      expect(buttons[1].text()).toContain("重置");
      expect(buttons[2].text()).toContain("展开");

      await buttons[0].trigger("click");
      expect(wrapper.emitted("search")).toHaveLength(1);

      await buttons[1].trigger("click");
      expect(wrapper.emitted("reset")).toHaveLength(1);

      await buttons[2].trigger("click");
      expect(wrapper.emitted("update:expanded")?.[0]).toEqual([true]);
      expect(resizeSpy).toHaveBeenCalled();
      resizeSpy.mockRestore();
    });
  });

  describe("3. 存单四档付息频率契约、操作列下拉菜单、账单悬浮球去重与全局架构约束", () => {
    it("aligns DEPOSIT_PAY_FREQUENCY_OPTIONS strictly with backend DepositPayFrequencyEnum (1/2/3/4)", () => {
      expect(DEPOSIT_PAY_FREQUENCY_OPTIONS).toEqual([
        { value: 1, label: "按月付息" },
        { value: 2, label: "按季付息" },
        { value: 3, label: "按半年付息" },
        { value: 4, label: "按年付息" }
      ]);
    });

    it("verifies deposit workbench, bill page deduplication, toolbar spacing & zero copy-pasted search buttons", () => {
      const rootDir = resolve(__dirname, "../..");
      const depositAddSrc = readFileSync(
        resolve(rootDir, "src/views/fortune/deposit/deposit-add.vue"),
        "utf-8"
      );
      // 存期(月) 已改为 100% 宽度，且计息日基准使用多行防裁切样式类
      expect(depositAddSrc).not.toContain('style="width: 140px"');
      expect(depositAddSrc).toContain('class="fortune-multiline-option"');

      // 存单列表操作列使用 el-dropdown 承载电子存单/提前支取/续存/作废，列宽紧凑 156，且移除 table-layout="auto"
      const depositIndexSrc = readFileSync(
        resolve(rootDir, "src/views/fortune/deposit/index.vue"),
        "utf-8"
      );
      expect(depositIndexSrc).not.toContain('table-layout="auto"');
      expect(depositIndexSrc).toContain("handleRowActionCommand");
      expect(depositIndexSrc).toContain('command="shareSingle"');
      expect(depositIndexSrc).toContain('command="earlyWithdraw"');
      expect(depositIndexSrc).toContain('command="void"');
      expect(depositIndexSrc).toContain("width: 156");

      // 提前支取弹窗使用 720px 宽度 + 156px 标签宽度 + white-space: nowrap 防止「活期挂牌年利率(%)」折行
      const earlyWithdrawSrc = readFileSync(
        resolve(
          rootDir,
          "src/views/fortune/deposit/deposit-early-withdraw.vue"
        ),
        "utf-8"
      );
      expect(earlyWithdrawSrc).toContain('width="720px"');
      expect(earlyWithdrawSrc).toContain('label-width="156px"');
      expect(earlyWithdrawSrc).toContain("white-space: nowrap");

      // 分享海报弹窗右下角两行导出按钮采用 flex-col gap-3 + grid-cols-2 gap-3 + !ml-0 消除上下紧贴与宽度错位
      const shareModalSrc = readFileSync(
        resolve(rootDir, "src/views/fortune/deposit/deposit-share-modal.vue"),
        "utf-8"
      );
      expect(shareModalSrc).toContain("flex flex-col gap-3");
      expect(shareModalSrc).toContain("grid grid-cols-2 gap-3 w-full");
      expect(shareModalSrc).toContain('class="w-full !ml-0"');

      // 账单管理页已移除重复挂载的 GlobalAddBtn 及 table-layout="auto"
      const billIndexSrc = readFileSync(
        resolve(rootDir, "src/views/fortune/bill/index.vue"),
        "utf-8"
      );
      expect(billIndexSrc).not.toContain("global-add-bill-button");
      expect(billIndexSrc).not.toContain("<GlobalAddBtn");
      expect(billIndexSrc).not.toContain('table-layout="auto"');

      // PureTableBar 已统一使用 fortune-toolbar-buttons 等距容器并绑定 ResizeObserver 自适应单屏联动
      const barSrc = readFileSync(
        resolve(rootDir, "src/components/RePureTableBar/src/bar.tsx"),
        "utf-8"
      );
      expect(barSrc).toContain("fortune-toolbar-buttons");
      expect(barSrc).toContain("ResizeObserver");
      expect(barSrc).toContain("syncAdaptiveTableHeight");
    });
  });
});
