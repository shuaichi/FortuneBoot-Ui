import { computed, readonly, ref } from "vue";

/**
 * 全站收支配色方案（对齐移动端 FortuneBoot-App FinanceColorMode 四种语义配色，默认红收绿支 mode_a）。
 *
 * 【工程约束 / 防误报】：
 * 1. 国内个人/家庭记账场景默认必须为「红色收入、绿色支出」（mode_a），同时提供国际惯例与两种色觉无障碍方案。
 * 2. 通过模块级响应式单例 + `:root` CSS 变量（`--fortune-income-color` / `--fortune-expense-color`）双通道同步，
 *    确保普通 DOM 文本与 ECharts Canvas 图表在切换配色或深浅色主题时零刷新实时联动。
 */
export type FinanceColorMode = "mode_a" | "mode_b" | "mode_c" | "mode_d";

export const FINANCE_COLOR_STORAGE_KEY = "fortune-finance-color-mode";
export const DEFAULT_FINANCE_COLOR_MODE: FinanceColorMode = "mode_a";

export interface FinanceColorTokens {
  income: string;
  incomeSoft: string;
  incomePalette: readonly [string, string, string, string, string];
  expense: string;
  expenseSoft: string;
  expensePalette: readonly [string, string, string, string, string];
}

export interface FinanceColorPreset {
  mode: FinanceColorMode;
  label: string;
  subLabel: string;
  light: FinanceColorTokens;
  dark: FinanceColorTokens;
}

export const FINANCE_COLOR_PRESETS: readonly FinanceColorPreset[] = [
  {
    mode: "mode_a",
    label: "红收绿支",
    subLabel: "国内默认",
    light: {
      income: "#C91F16",
      incomeSoft: "#FDECEC",
      incomePalette: ["#FDECEC", "#F9C5C2", "#F1908A", "#DF554D", "#C91F16"],
      expense: "#157330",
      expenseSoft: "#E8F5E9",
      expensePalette: ["#E8F5E9", "#BFE5C8", "#8AD09C", "#4BAE66", "#157330"]
    },
    dark: {
      income: "#FF6961",
      incomeSoft: "rgba(255, 105, 97, 0.16)",
      incomePalette: ["#4A1F1D", "#782B27", "#A93B35", "#D9524B", "#FF6961"],
      expense: "#34D364",
      expenseSoft: "rgba(52, 211, 100, 0.16)",
      expensePalette: ["#143D22", "#1D5E32", "#268544", "#2EAD54", "#34D364"]
    }
  },
  {
    mode: "mode_b",
    label: "绿收红支",
    subLabel: "国际惯例",
    light: {
      income: "#157330",
      incomeSoft: "#E8F5E9",
      incomePalette: ["#E8F5E9", "#BFE5C8", "#8AD09C", "#4BAE66", "#157330"],
      expense: "#C91F16",
      expenseSoft: "#FDECEC",
      expensePalette: ["#FDECEC", "#F9C5C2", "#F1908A", "#DF554D", "#C91F16"]
    },
    dark: {
      income: "#34D364",
      incomeSoft: "rgba(52, 211, 100, 0.16)",
      incomePalette: ["#143D22", "#1D5E32", "#268544", "#2EAD54", "#34D364"],
      expense: "#FF6961",
      expenseSoft: "rgba(255, 105, 97, 0.16)",
      expensePalette: ["#4A1F1D", "#782B27", "#A93B35", "#D9524B", "#FF6961"]
    }
  },
  {
    mode: "mode_c",
    label: "琥珀收蓝支",
    subLabel: "红绿色觉友好",
    light: {
      income: "#9A5200",
      incomeSoft: "#FEF3C7",
      incomePalette: ["#FEF3C7", "#FDE08D", "#F7BE4F", "#CA8218", "#9A5200"],
      expense: "#0059D6",
      expenseSoft: "#DBEAFE",
      expensePalette: ["#DBEAFE", "#B3D4FC", "#79B2F9", "#3887EE", "#0059D6"]
    },
    dark: {
      income: "#FFB340",
      incomeSoft: "rgba(255, 179, 64, 0.16)",
      incomePalette: ["#4A310A", "#754D10", "#A66D19", "#D6902B", "#FFB340"],
      expense: "#60A5FA",
      expenseSoft: "rgba(96, 165, 250, 0.16)",
      expensePalette: ["#132F57", "#1D4985", "#2E66B5", "#4786DB", "#60A5FA"]
    }
  },
  {
    mode: "mode_d",
    label: "蓝收绯红支",
    subLabel: "蓝黄色觉友好",
    light: {
      income: "#0059D6",
      incomeSoft: "#DBEAFE",
      incomePalette: ["#DBEAFE", "#B3D4FC", "#79B2F9", "#3887EE", "#0059D6"],
      expense: "#991B1B",
      expenseSoft: "#FEE2E2",
      expensePalette: ["#FEE2E2", "#F9B8B8", "#EE8686", "#C84B4B", "#991B1B"]
    },
    dark: {
      income: "#60A5FA",
      incomeSoft: "rgba(96, 165, 250, 0.16)",
      incomePalette: ["#132F57", "#1D4985", "#2E66B5", "#4786DB", "#60A5FA"],
      expense: "#FCA5A5",
      expenseSoft: "rgba(252, 165, 165, 0.16)",
      expensePalette: ["#471818", "#732626", "#A33B3B", "#D16868", "#FCA5A5"]
    }
  }
] as const;

const VALID_MODES = new Set<string>(FINANCE_COLOR_PRESETS.map(p => p.mode));

export function normalizeFinanceColorMode(raw: unknown): FinanceColorMode {
  if (typeof raw === "string" && VALID_MODES.has(raw)) {
    return raw as FinanceColorMode;
  }
  return DEFAULT_FINANCE_COLOR_MODE;
}

function readStoredMode(): FinanceColorMode {
  if (typeof window === "undefined" || !window.localStorage) {
    return DEFAULT_FINANCE_COLOR_MODE;
  }
  try {
    return normalizeFinanceColorMode(
      window.localStorage.getItem(FINANCE_COLOR_STORAGE_KEY)
    );
  } catch {
    return DEFAULT_FINANCE_COLOR_MODE;
  }
}

function detectDarkHtml(): boolean {
  if (typeof document === "undefined" || !document.documentElement) {
    return false;
  }
  return document.documentElement.classList.contains("dark");
}

const currentMode = ref<FinanceColorMode>(readStoredMode());
const isDarkHtml = ref<boolean>(detectDarkHtml());
let observerInstalled = false;

export function resolveFinanceColorTokens(
  mode: FinanceColorMode = currentMode.value,
  dark: boolean = isDarkHtml.value
): FinanceColorTokens {
  const preset =
    FINANCE_COLOR_PRESETS.find(item => item.mode === mode) ??
    FINANCE_COLOR_PRESETS[0];
  return dark ? preset.dark : preset.light;
}

export function applyFinanceColorCssVars(
  mode: FinanceColorMode = currentMode.value,
  dark: boolean = isDarkHtml.value
): void {
  if (typeof document === "undefined" || !document.documentElement) return;
  const tokens = resolveFinanceColorTokens(mode, dark);
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--fortune-income-color", tokens.income);
  rootStyle.setProperty("--fortune-expense-color", tokens.expense);
  rootStyle.setProperty("--fortune-income-bg", tokens.incomeSoft);
  rootStyle.setProperty("--fortune-expense-bg", tokens.expenseSoft);
  document.documentElement.setAttribute("data-finance-color-mode", mode);
}

export function setFinanceColorMode(nextMode: unknown): FinanceColorMode {
  const normalized = normalizeFinanceColorMode(nextMode);
  currentMode.value = normalized;
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(FINANCE_COLOR_STORAGE_KEY, normalized);
    } catch {
      // ignore storage quota errors
    }
  }
  isDarkHtml.value = detectDarkHtml();
  applyFinanceColorCssVars(normalized, isDarkHtml.value);
  return normalized;
}

export function resetFinanceColorMode(): FinanceColorMode {
  return setFinanceColorMode(DEFAULT_FINANCE_COLOR_MODE);
}

export function initFinanceColorSystem(): void {
  currentMode.value = readStoredMode();
  isDarkHtml.value = detectDarkHtml();
  applyFinanceColorCssVars(currentMode.value, isDarkHtml.value);

  if (
    !observerInstalled &&
    typeof MutationObserver !== "undefined" &&
    typeof document !== "undefined" &&
    document.documentElement
  ) {
    observerInstalled = true;
    const observer = new MutationObserver(() => {
      const nextDark = detectDarkHtml();
      if (nextDark !== isDarkHtml.value) {
        isDarkHtml.value = nextDark;
        applyFinanceColorCssVars(currentMode.value, nextDark);
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"]
    });
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "").trim();
  if (clean.length !== 6) return hex;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return hex;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function useFinanceColor() {
  if (!observerInstalled) {
    initFinanceColorSystem();
  }
  const activeTokens = computed(() =>
    resolveFinanceColorTokens(currentMode.value, isDarkHtml.value)
  );
  const incomeColor = computed(() => activeTokens.value.income);
  const expenseColor = computed(() => activeTokens.value.expense);
  const incomeLightColor = computed(() => activeTokens.value.incomeSoft);
  const expenseLightColor = computed(() => activeTokens.value.expenseSoft);
  const incomePalette = computed(() => activeTokens.value.incomePalette);
  const expensePalette = computed(() => activeTokens.value.expensePalette);

  return {
    financeColorMode: readonly(currentMode),
    financeColorPresets: FINANCE_COLOR_PRESETS,
    setFinanceColorMode,
    resetFinanceColorMode,
    incomeColor,
    expenseColor,
    incomeLightColor,
    expenseLightColor,
    incomePalette,
    expensePalette
  };
}
