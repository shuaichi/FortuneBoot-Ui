import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import ElementPlus from "element-plus";
import { createPinia, setActivePinia } from "pinia";
import { markRaw } from "vue";
import { Wallet } from "@element-plus/icons-vue";
import {
  applyFinanceColorCssVars,
  describeFinanceColorMode,
  FINANCE_COLOR_PRESETS,
  resetFinanceColorMode,
  resolveFinanceColorTokens,
  setFinanceColorMode
} from "@/utils/financeColor";
import {
  isHeterogeneousDepositPayDay,
  resolveRecommendedDayCountType
} from "@/utils/depositContract";
import { buildMobilePairingPayload } from "@/utils/appPairing";
import SummaryCard from "@/views/fortune/statistics/base/summaryCard.vue";

const mockSetOption = vi.fn();
const mockResize = vi.fn();
const mockDispose = vi.fn();
const mockOn = vi.fn();

vi.mock("echarts", () => ({
  init: vi.fn(() => ({
    setOption: mockSetOption,
    resize: mockResize,
    dispose: mockDispose,
    on: mockOn
  }))
}));

const mockGetTotalAssets = vi.fn();
vi.mock("@/api/fortune/include", () => ({
  getTotalAssets: (...args: unknown[]) => mockGetTotalAssets(...args),
  getTotalLiabilities: vi.fn(),
  getIncomeTrends: vi.fn(),
  getExpenseTrends: vi.fn(),
  TrendTimeGranularity: {
    Weekly: 1,
    Monthly: 2,
    Yearly: 3,
    HistoricalYearly: 4
  }
}));

const mockGetAvatarStorageConfig = vi.fn();
const mockUpdateAvatarStorageConfig = vi.fn();
const mockMigrateAvatarStorage = vi.fn();
vi.mock("@/api/system/config", async importOriginal => {
  const actual = await importOriginal<typeof import("@/api/system/config")>();
  return {
    ...actual,
    getAvatarStorageConfigApi: (...args: unknown[]) =>
      mockGetAvatarStorageConfig(...args),
    updateAvatarStorageConfigApi: (...args: unknown[]) =>
      mockUpdateAvatarStorageConfig(...args),
    migrateAvatarStorageApi: (...args: unknown[]) =>
      mockMigrateAvatarStorage(...args)
  };
});

import TotalAssetsPie from "@/views/welcome/chart/TotalAssetsPie.vue";
import AvatarStorageCard from "@/views/system/config/avatar-storage-card.vue";
import { useUserStoreHook } from "@/store/modules/user";

describe("FortuneBoot v1.9.1 跨端 6 项生产级修复、版本对齐与增强门禁套件", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
    resetFinanceColorMode();
    mockSetOption.mockClear();
    mockResize.mockClear();
    mockDispose.mockClear();
    mockOn.mockClear();
    mockGetTotalAssets.mockReset();
    mockGetAvatarStorageConfig.mockReset();
    mockUpdateAvatarStorageConfig.mockReset();
    mockMigrateAvatarStorage.mockReset();
  });

  describe("Task 1: TotalAssetsPie 空白死锁修复、空状态、多币种与暗色重绘", () => {
    it("initializes ECharts cleanly after loading without v-if timing deadlock and formats multi-currency & mask toggle", async () => {
      mockGetTotalAssets.mockResolvedValueOnce({
        data: [
          { name: "招商银行", value: 120000 },
          { name: "美元定存", value: 30000 }
        ]
      });

      const wrapper = mount(TotalAssetsPie, {
        global: { plugins: [ElementPlus] },
        props: {
          groupId: 1,
          showAmount: true,
          currency: "USD"
        }
      });

      await flushPromises();
      expect(mockSetOption).toHaveBeenCalled();
      const firstOpt = mockSetOption.mock.calls.at(-1)?.[0];
      expect(firstOpt.graphic[0].children[0].style.text).toContain("US$");
      expect(firstOpt.graphic[0].children[0].style.text).not.toContain("元");

      // 切换金额脱敏小眼睛 -> 立即重绘为 ****
      await wrapper.setProps({ showAmount: false });
      await flushPromises();
      const maskedOpt = mockSetOption.mock.calls.at(-1)?.[0];
      expect(maskedOpt.graphic[0].children[0].style.text).toBe("****");
      wrapper.unmount();
      expect(mockDispose).toHaveBeenCalled();
    });

    it("renders el-empty '暂无资产账户' when account list is empty", async () => {
      mockGetTotalAssets.mockResolvedValueOnce({ data: [] });

      const wrapper = mount(TotalAssetsPie, {
        global: { plugins: [ElementPlus] },
        props: {
          groupId: 2,
          showAmount: true,
          currency: "CNY"
        }
      });

      await flushPromises();
      expect(wrapper.text()).toContain("暂无资产账户");
      wrapper.unmount();
    });
  });

  describe("Task 2: 四套收支配色 100% 对齐移动端 58 色白名单与实心圆底分离", () => {
    it("matches every exact light/dark Soft, Foreground, and Solid Hex in the 58-color whitelist", () => {
      expect(FINANCE_COLOR_PRESETS).toHaveLength(4);

      // mode_a: 朱砂红收 / 翡翠绿支
      expect(resolveFinanceColorTokens("mode_a", false)).toMatchObject({
        income: "#C91F16",
        incomeSoft: "#FEF2F2",
        incomeSolid: "#C91F16",
        expense: "#157330",
        expenseSoft: "#F0FDFA",
        expenseSolid: "#157330"
      });
      expect(resolveFinanceColorTokens("mode_a", true)).toMatchObject({
        income: "#FF6961",
        incomeSoft: "#281114",
        incomeSolid: "#C91F16",
        expense: "#34D364",
        expenseSoft: "#082421",
        expenseSolid: "#157330"
      });

      // mode_b: 翡翠绿收 / 朱砂红支
      expect(resolveFinanceColorTokens("mode_b", false)).toMatchObject({
        income: "#157330",
        incomeSoft: "#F0FDFA",
        incomeSolid: "#157330",
        expense: "#C91F16",
        expenseSoft: "#FEF2F2",
        expenseSolid: "#C91F16"
      });
      expect(resolveFinanceColorTokens("mode_b", true)).toMatchObject({
        income: "#34D364",
        incomeSoft: "#082421",
        incomeSolid: "#157330",
        expense: "#FF6961",
        expenseSoft: "#281114",
        expenseSolid: "#C91F16"
      });

      // mode_c: 深琥珀收 / 焦点蓝支
      expect(resolveFinanceColorTokens("mode_c", false)).toMatchObject({
        income: "#9A5200",
        incomeSoft: "#FFFBEB",
        incomeSolid: "#9A5200",
        expense: "#0059D6",
        expenseSoft: "#F0F7FF",
        expenseSolid: "#0059D6"
      });
      expect(resolveFinanceColorTokens("mode_c", true)).toMatchObject({
        income: "#FFB340",
        incomeSoft: "#241A08",
        incomeSolid: "#9A5200",
        expense: "#60A5FA",
        expenseSoft: "#132038",
        expenseSolid: "#0A60DB"
      });

      // mode_d: 焦点蓝收 / 深绯红支
      expect(resolveFinanceColorTokens("mode_d", false)).toMatchObject({
        income: "#0059D6",
        incomeSoft: "#F0F7FF",
        incomeSolid: "#0059D6",
        expense: "#991B1B",
        expenseSoft: "#FEF2F2",
        expenseSolid: "#991B1B"
      });
      expect(resolveFinanceColorTokens("mode_d", true)).toMatchObject({
        income: "#60A5FA",
        incomeSoft: "#132038",
        incomeSolid: "#0A60DB",
        expense: "#FCA5A5",
        expenseSoft: "#281114",
        expenseSolid: "#991B1B"
      });
    });

    it("injects --fortune-income-solid / --fortune-expense-solid and separates foreground from solidFill in SummaryCard", () => {
      setFinanceColorMode("mode_c");
      applyFinanceColorCssVars("mode_c", true);
      const style = document.documentElement.style;
      expect(style.getPropertyValue("--fortune-income-color")).toBe("#FFB340");
      expect(style.getPropertyValue("--fortune-income-bg")).toBe("#241A08");
      expect(style.getPropertyValue("--fortune-income-solid")).toBe("#9A5200");
      expect(style.getPropertyValue("--fortune-expense-color")).toBe("#60A5FA");
      expect(style.getPropertyValue("--fortune-expense-bg")).toBe("#132038");
      expect(style.getPropertyValue("--fortune-expense-solid")).toBe("#0A60DB");

      const card = mount(SummaryCard, {
        global: { plugins: [ElementPlus] },
        props: {
          label: "本期支出",
          value: 485384,
          icon: markRaw(Wallet),
          accent: "#60A5FA",
          solidFill: "#0A60DB",
          currency: "CNY",
          showAmount: true
        }
      });
      const rootAttrStyle = card.attributes("style") || "";
      expect(rootAttrStyle).toContain("--accent: #60A5FA");
      expect(rootAttrStyle).toContain("--accent-solid: #0A60DB");
      expect(describeFinanceColorMode("mode_d")).toEqual({
        mode: "mode_d",
        label: "蓝收绯红支",
        incomeColorName: "焦点蓝",
        expenseColorName: "深绯红"
      });
    });

    it("eliminates legacy Element Plus hardcoded colors (#f56c6c / #67c23a / #409eff / #e6a23c) across target views", () => {
      const rootDir = resolve(__dirname, "../..");
      const filesToCheck = [
        "src/views/welcome/index.vue",
        "src/views/welcome/chart/TotalAssetsPie.vue",
        "src/views/welcome/chart/TotalLiabilitiesPie.vue",
        "src/views/welcome/chart/IncomeExpenseTrend.vue",
        "src/views/fortune/statistics/base/summaryCard.vue",
        "src/views/fortune/statistics/assets-liabilities/page.vue",
        "src/views/fortune/statistics/loan-finance/page.vue"
      ];
      for (const rel of filesToCheck) {
        const content = readFileSync(resolve(rootDir, rel), "utf-8");
        expect(content).not.toMatch(/#f56c6c|#67c23a|#409eff|#e6a23c/i);
      }
      const billFormSrc = readFileSync(
        resolve(rootDir, "src/views/fortune/bill/bill-form.vue"),
        "utf-8"
      );
      expect(billFormSrc).not.toMatch(/#67c23a|#e6a23c/i);
    });
  });

  describe("Task 3: Web 登录页 100dvh 免滚动一屏置底与深蓝波浪防撞色胶囊", () => {
    it("constrains login page within 100dvh flex viewport and wraps footer in frosted glass pill", () => {
      const rootDir = resolve(__dirname, "../..");
      const loginVue = readFileSync(
        resolve(rootDir, "src/views/login/index.vue"),
        "utf-8"
      );
      const loginCss = readFileSync(
        resolve(rootDir, "src/style/login.css"),
        "utf-8"
      );

      expect(loginVue).toContain('class="login-page select-none"');
      expect(loginVue).toContain('class="login-footer__pill"');
      expect(loginCss).toContain("height: 100dvh;");
      expect(loginCss).not.toContain("width: 100vw;\n  height: 100vh;");
      expect(loginCss).toContain("backdrop-filter: blur(12px);");
      expect(loginCss).toContain("html.dark .login-footer__pill");

      const pkgJson = JSON.parse(
        readFileSync(resolve(rootDir, "package.json"), "utf-8")
      );
      const serverCfgJson = JSON.parse(
        readFileSync(resolve(rootDir, "public/serverConfig.json"), "utf-8")
      );
      expect(pkgJson.version).toBe("1.9.2");
      expect(serverCfgJson.Version).toBe("1.9.2");
      expect(loginVue).toContain("version: {{ appVersion }}");
      expect(loginVue).toContain('"1.9.2"');
    });
  });

  describe("Task 4: 存单异日固定付息自动联动推荐 Actual/360 与次月合并付息提示", () => {
    it("detects heterogeneous payDay vs startDate day and recommends Actual/360 (3)", () => {
      // 6月15日存 + 20日付 -> 异日固定付息 -> 自动推荐 Actual/360 (3)
      expect(isHeterogeneousDepositPayDay(2, "2026-06-15", 20)).toBe(true);
      expect(
        resolveRecommendedDayCountType({
          currencyCode: "CNY",
          interestType: 2,
          startDate: "2026-06-15",
          payDay: 20
        })
      ).toBe(3);

      // 6月15日存 + 15日付（或未填 payDay）-> 同日对月 -> 保持 CNY 默认 30/360 (1)
      expect(isHeterogeneousDepositPayDay(2, "2026-06-15", 15)).toBe(false);
      expect(
        resolveRecommendedDayCountType({
          currencyCode: "CNY",
          interestType: 2,
          startDate: "2026-06-15",
          payDay: 15
        })
      ).toBe(1);
    });
  });

  describe("Task 5: 超管专属头像存储策略与目录穿越/tls 拦截", () => {
    it("hides avatar storage panel completely for non-super-admin users", async () => {
      const userStore = useUserStoreHook();
      userStore.SET_ROLES(["common"]);
      userStore.currentUserInfo = { userId: 2, username: "alice" };

      const wrapper = mount(AvatarStorageCard, {
        global: { plugins: [ElementPlus] }
      });
      await flushPromises();
      expect(mockGetAvatarStorageConfig).not.toHaveBeenCalled();
      expect(
        wrapper.find('[data-testid="super-admin-avatar-storage-card"]').exists()
      ).toBe(false);
    });

    it("renders avatar storage panel for super-admin, locks baseRootDir prefix, and blocks ../ or tls subpaths", async () => {
      const userStore = useUserStoreHook();
      userStore.SET_ROLES(["admin"]);
      userStore.currentUserInfo = { userId: 1, username: "admin" };

      mockGetAvatarStorageConfig.mockResolvedValueOnce({
        data: {
          storageMode: "DATABASE",
          baseRootDir: "/data/fortuneboot",
          diskSubDir: "attachment/avatar",
          effectiveDiskDir: "/data/fortuneboot/attachment/avatar",
          legacyDiskDir: "/data/fortuneboot/profile/avatar",
          dbAvatarCount: 3,
          diskAvatarCount: 1,
          legacyDiskAvatarCount: 2
        }
      });

      const wrapper = mount(AvatarStorageCard, {
        global: { plugins: [ElementPlus] }
      });
      await flushPromises();

      const card = wrapper.find(
        '[data-testid="super-admin-avatar-storage-card"]'
      );
      expect(card.exists()).toBe(true);
      expect(card.text()).toContain("/data/fortuneboot/");
      expect(card.text()).toContain("数据库存量：3 个");

      // 切换为磁盘模式并校验非法路径拦截
      const vm = wrapper.vm as unknown as {
        form: { storageMode: string; diskSubDir: string };
        subDirError: string;
      };
      vm.form.storageMode = "LOCAL_DISK";
      vm.form.diskSubDir = "../outside";
      await flushPromises();
      expect(vm.subDirError).toContain("仅允许字母、数字");

      vm.form.diskSubDir = "tls/certs";
      await flushPromises();
      expect(vm.subDirError).toContain("禁止将头像存储路径指向 tls");

      vm.form.diskSubDir = "attachment/avatar";
      await flushPromises();
      expect(vm.subDirError).toBe("");
    });
  });

  describe("Task 6: Web 端已登录态「连接手机 App」配对 URI 组装与多布局入口", () => {
    it("builds fortuneboot-pin://pair URI compatible with FortuneBoot-App and flags HTTP downgrade gently", () => {
      const fp =
        "a1b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff00";

      // 1. HTTPS 8443 自签直连
      const httpsModel = buildMobilePairingPayload(
        {
          protocol: "https:",
          hostname: "192.168.1.100",
          port: "8443",
          origin: "https://192.168.1.100:8443"
        },
        {
          tlsActive: true,
          serverPort: 8443,
          certSha256Fingerprint: fp.toUpperCase()
        }
      );
      expect(httpsModel.isHttpProtocol).toBe(false);
      expect(httpsModel.hasValidFingerprint).toBe(true);
      expect(httpsModel.fingerprint64).toBe(fp);
      expect(httpsModel.oob8).toBe("DDEEFF00");
      expect(httpsModel.pairingUri).toBe(
        `fortuneboot-pin://pair?url=${encodeURIComponent("https://192.168.1.100:8443")}&fp=${fp}&host=192.168.1.100&port=8443`
      );

      // 2. IPv6 字面量地址自动剥离 host 参数方括号对齐移动端解析器
      const ipv6Model = buildMobilePairingPayload(
        {
          protocol: "https:",
          hostname: "[fd00::88]",
          port: "8443",
          origin: "https://[fd00::88]:8443"
        },
        {
          tlsActive: true,
          serverPort: 8443,
          certSha256Fingerprint: fp
        }
      );
      expect(ipv6Model.pairingUri).toContain("host=fd00%3A%3A88&port=8443");

      // 3. HTTP 明文访问触发温和 HTTPS 升级提示
      const httpModel = buildMobilePairingPayload(
        {
          protocol: "http:",
          hostname: "192.168.1.100",
          port: "8080",
          origin: "http://192.168.1.100:8080"
        },
        {
          tlsActive: false,
          serverPort: 8080
        }
      );
      expect(httpModel.isHttpProtocol).toBe(true);
      expect(httpModel.suggestedHttpsUrl).toBe("https://192.168.1.100:8443");
    });

    it("wires '连接手机 App' entry into all 3 navigation headers and personal center", () => {
      const rootDir = resolve(__dirname, "../..");
      for (const rel of [
        "src/layout/components/navbar.vue",
        "src/layout/components/sidebar/mixNav.vue",
        "src/layout/components/sidebar/horizontal.vue",
        "src/views/system/user/profile/index.vue"
      ]) {
        const src = readFileSync(resolve(rootDir, rel), "utf-8");
        expect(src).toContain("连接手机 App");
        expect(src).toContain("ConnectAppDialog");
      }
    });
  });
});
