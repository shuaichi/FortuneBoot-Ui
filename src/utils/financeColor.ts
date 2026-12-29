import { computed, readonly, ref } from "vue";

/**
 * 全站收支配色方案（100% 对齐移动端 FortuneBoot-App 58 色白名单与 FinanceColorMode 四种语义配色，默认红收绿支 mode_a）。
 *
 * 【工程约束 / 防误报】：
 * 1. 国内个人/家庭记账场景默认必须为「红色收入、绿色支出」（mode_a），同时提供国际惯例（mode_b）与两种色觉无障碍方案（mode_c / mode_d）。
 * 2. 浅色与深色下的 Soft 底色、Foreground 前景色与 Solid 实心填充色逐字节对齐移动端 58 色白名单精确 Hex（零临时 rgba 漂移），
 *    并通过模块级响应式单例 + `:root` CSS 变量双通道同步，确保 DOM 数字/圆形实心图标与 ECharts Canvas 图表实时联动。
 */
export type FinanceColorMode = "mode_a" | "mode_b" | "mode_c" | "mode_d";

export const FINANCE_COLOR_STORAGE_KEY = "fortune-finance-color-mode";
export const DEFAULT_FINANCE_COLOR_MODE: FinanceColorMode = "mode_a";

export interface FinanceColorTokens {
  income: string;
  incomeSoft: string;
  incomeSolid: string;
  incomePalette: readonly [string, string, string, string, string];
  expense: string;
  expenseSoft: string;
  expenseSolid: string;
  expensePalette: readonly [string, string, string, string, string];
}

export interface FinanceColorPreset {
  mode: FinanceColorMode;
  label: string;
  subLabel: string;
  incomeColorName: string;
  expenseColorName: string;
  light: FinanceColorTokens;
  dark: FinanceColorTokens;
}

export const FINANCE_SEMANTIC_TOKENS = {
  light: {
    focusBlue: "#0059D6",
    focusBlueSoft: "#F0F7FF",
    focusBlueSolid: "#0059D6",
    amber: "#9A5200",
    amberSoft: "#FFFBEB",
    amberSolid: "#9A5200",
    slate: "#475569",
    slateSolid: "#475569",
    vermilion: "#C91F16",
    emerald: "#157330"
  },
  dark: {
    focusBlue: "#60A5FA",
    focusBlueSoft: "#132038",
    focusBlueSolid: "#0A60DB",
    amber: "#FFB340",
    amberSoft: "#241A08",
    amberSolid: "#9A5200",
    slate: "#A1A1AA",
    slateSolid: "#475569",
    vermilion: "#FF6961",
    emerald: "#34D364"
  }
} as const;

export const FINANCE_COLOR_PRESETS: readonly FinanceColorPreset[] = [
  {
    mode: "mode_a",
    label: "红收绿支",
    subLabel: "国内默认",
    incomeColorName: "朱砂红",
    expenseColorName: "翡翠绿",
    light: {
      income: "#C91F16",
      incomeSoft: "#FEF2F2",
      incomeSolid: "#C91F16",
      incomePalette: ["#FEF2F2", "#F9C5C2", "#F1908A", "#DF554D", "#C91F16"],
      expense: "#157330",
      expenseSoft: "#F0FDFA",
      expenseSolid: "#157330",
      expensePalette: ["#F0FDFA", "#BFE5C8", "#8AD09C", "#4BAE66", "#157330"]
    },
    dark: {
      income: "#FF6961",
      incomeSoft: "#281114",
      incomeSolid: "#C91F16",
      incomePalette: ["#281114", "#782B27", "#A93B35", "#D9524B", "#FF6961"],
      expense: "#34D364",
      expenseSoft: "#082421",
      expenseSolid: "#157330",
      expensePalette: ["#082421", "#1D5E32", "#268544", "#2EAD54", "#34D364"]
    }
  },
  {
    mode: "mode_b",
    label: "绿收红支",
    subLabel: "国际惯例",
    incomeColorName: "翡翠绿",
    expenseColorName: "朱砂红",
    light: {
      income: "#157330",
      incomeSoft: "#F0FDFA",
      incomeSolid: "#157330",
      incomePalette: ["#F0FDFA", "#BFE5C8", "#8AD09C", "#4BAE66", "#157330"],
      expense: "#C91F16",
      expenseSoft: "#FEF2F2",
      expenseSolid: "#C91F16",
      expensePalette: ["#FEF2F2", "#F9C5C2", "#F1908A", "#DF554D", "#C91F16"]
    },
    dark: {
      income: "#34D364",
      incomeSoft: "#082421",
      incomeSolid: "#157330",
      incomePalette: ["#082421", "#1D5E32", "#268544", "#2EAD54", "#34D364"],
      expense: "#FF6961",
      expenseSoft: "#281114",
      expenseSolid: "#C91F16",
      expensePalette: ["#281114", "#782B27", "#A93B35", "#D9524B", "#FF6961"]
    }
  },
  {
    mode: "mode_c",
    label: "琥珀收蓝支",
    subLabel: "红绿色觉友好",
    incomeColorName: "深琥珀",
    expenseColorName: "焦点蓝",
    light: {
      income: "#9A5200",
      incomeSoft: "#FFFBEB",
      incomeSolid: "#9A5200",
      incomePalette: ["#FFFBEB", "#FDE08D", "#F7BE4F", "#CA8218", "#9A5200"],
      expense: "#0059D6",
      expenseSoft: "#F0F7FF",
      expenseSolid: "#0059D6",
      expensePalette: ["#F0F7FF", "#B3D4FC", "#79B2F9", "#3887EE", "#0059D6"]
    },
    dark: {
      income: "#FFB340",
      incomeSoft: "#241A08",
      incomeSolid: "#9A5200",
      incomePalette: ["#241A08", "#754D10", "#A66D19", "#D6902B", "#FFB340"],
      expense: "#60A5FA",
      expenseSoft: "#132038",
      expenseSolid: "#0A60DB",
      expensePalette: ["#132038", "#1D4985", "#2E66B5", "#4786DB", "#60A5FA"]
    }
  },
  {
    mode: "mode_d",
    label: "蓝收绯红支",
    subLabel: "蓝黄色觉友好",
    incomeColorName: "焦点蓝",
    expenseColorName: "深绯红",
    light: {
      income: "#0059D6",
      incomeSoft: "#F0F7FF",
      incomeSolid: "#0059D6",
      incomePalette: ["#F0F7FF", "#B3D4FC", "#79B2F9", "#3887EE", "#0059D6"],
      expense: "#991B1B",
      expenseSoft: "#FEF2F2",
      expenseSolid: "#991B1B",
      expensePalette: ["#FEF2F2", "#F9B8B8", "#EE8686", "#C84B4B", "#991B1B"]
    },
    dark: {
      income: "#60A5FA",
      incomeSoft: "#132038",
      incomeSolid: "#0A60DB",
      incomePalette: ["#132038", "#1D4985", "#2E66B5", "#4786DB", "#60A5FA"],
      expense: "#FCA5A5",
      expenseSoft: "#281114",
      expenseSolid: "#991B1B",
      expensePalette: ["#281114", "#732626", "#A33B3B", "#D16868", "#FCA5A5"]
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

export function getFinanceColorPreset(
  mode: FinanceColorMode = currentMode.value
): FinanceColorPreset {
  return (
    FINANCE_COLOR_PRESETS.find(item => item.mode === mode) ??
    FINANCE_COLOR_PRESETS[0]
  );
}

export function describeFinanceColorMode(
  mode: FinanceColorMode = currentMode.value
): {
  mode: FinanceColorMode;
  label: string;
  incomeColorName: string;
  expenseColorName: string;
} {
  const preset = getFinanceColorPreset(mode);
  return {
    mode: preset.mode,
    label: preset.label,
    incomeColorName: preset.incomeColorName,
    expenseColorName: preset.expenseColorName
  };
}

export function resolveFinanceColorTokens(
  mode: FinanceColorMode = currentMode.value,
  dark: boolean = isDarkHtml.value
): FinanceColorTokens {
  const preset = getFinanceColorPreset(mode);
  return dark ? preset.dark : preset.light;
}

export function applyFinanceColorCssVars(
  mode: FinanceColorMode = currentMode.value,
  dark: boolean = isDarkHtml.value
): void {
  if (typeof document === "undefined" || !document.documentElement) return;
  const tokens = resolveFinanceColorTokens(mode, dark);
  const semantic = dark
    ? FINANCE_SEMANTIC_TOKENS.dark
    : FINANCE_SEMANTIC_TOKENS.light;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--fortune-income-color", tokens.income);
  rootStyle.setProperty("--fortune-expense-color", tokens.expense);
  rootStyle.setProperty("--fortune-income-bg", tokens.incomeSoft);
  rootStyle.setProperty("--fortune-expense-bg", tokens.expenseSoft);
  rootStyle.setProperty("--fortune-income-solid", tokens.incomeSolid);
  rootStyle.setProperty("--fortune-expense-solid", tokens.expenseSolid);
  rootStyle.setProperty("--fortune-focus-blue", semantic.focusBlue);
  rootStyle.setProperty("--fortune-focus-blue-bg", semantic.focusBlueSoft);
  rootStyle.setProperty("--fortune-focus-blue-solid", semantic.focusBlueSolid);
  rootStyle.setProperty("--fortune-amber-color", semantic.amber);
  rootStyle.setProperty("--fortune-amber-bg", semantic.amberSoft);
  rootStyle.setProperty("--fortune-amber-solid", semantic.amberSolid);
  rootStyle.setProperty("--fortune-slate-color", semantic.slate);
  rootStyle.setProperty("--fortune-slate-solid", semantic.slateSolid);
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
  const activeSemantic = computed(() =>
    isDarkHtml.value
      ? FINANCE_SEMANTIC_TOKENS.dark
      : FINANCE_SEMANTIC_TOKENS.light
  );
  const incomeColor = computed(() => activeTokens.value.income);
  const expenseColor = computed(() => activeTokens.value.expense);
  const incomeLightColor = computed(() => activeTokens.value.incomeSoft);
  const expenseLightColor = computed(() => activeTokens.value.expenseSoft);
  const incomeSolidColor = computed(() => activeTokens.value.incomeSolid);
  const expenseSolidColor = computed(() => activeTokens.value.expenseSolid);
  const incomePalette = computed(() => activeTokens.value.incomePalette);
  const expensePalette = computed(() => activeTokens.value.expensePalette);
  const focusBlueColor = computed(() => activeSemantic.value.focusBlue);
  const focusBlueSolidColor = computed(
    () => activeSemantic.value.focusBlueSolid
  );
  const amberColor = computed(() => activeSemantic.value.amber);
  const amberSolidColor = computed(() => activeSemantic.value.amberSolid);
  const slateColor = computed(() => activeSemantic.value.slate);
  const slateSolidColor = computed(() => activeSemantic.value.slateSolid);

  return {
    financeColorMode: readonly(currentMode),
    isDark: readonly(isDarkHtml),
    financeColorPresets: FINANCE_COLOR_PRESETS,
    setFinanceColorMode,
    resetFinanceColorMode,
    describeFinanceColorMode,
    incomeColor,
    expenseColor,
    incomeLightColor,
    expenseLightColor,
    incomeSolidColor,
    expenseSolidColor,
    incomePalette,
    expensePalette,
    focusBlueColor,
    focusBlueSolidColor,
    amberColor,
    amberSolidColor,
    slateColor,
    slateSolidColor
  };
}
