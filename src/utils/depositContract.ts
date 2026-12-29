/**
 * 存单派生流水角色权限矩阵、计息基准自动推导与家庭分享脱敏/折叠纯函数（PRD v2.1）
 *
 * 【工程约束 / 防误报】
 * 后端在 `FortuneBillVo` 中显式输出 `depositId` 与 `depositBillRole`（保持 `tradeTime` 全局序列化格式不变以兼容移动端 App v3.0 契约）。
 * 前端账单页与账单弹窗一律依据 `depositBillRole` 驱动字段禁用与删除拦截，绝不依赖脆弱的账单标题字符串前缀匹配。
 */

import { formatMoneyByCurrency } from "@/utils/currency";

export type DepositBillRole =
  | "PRINCIPAL_TRANSFER_IN"
  | "PRINCIPAL_INIT"
  | "INTEREST_PERIODIC"
  | "PRINCIPAL_MATURITY"
  | "INTEREST_EXTRA"
  | "PRINCIPAL_EARLY_WITHDRAW"
  | "INTEREST_EARLY_SETTLE";

export const DEPOSIT_BILL_ROLE_LABELS: Record<DepositBillRole, string> = {
  PRINCIPAL_TRANSFER_IN: "存单存入本金",
  PRINCIPAL_INIT: "存量存单初始化",
  INTEREST_PERIODIC: "存单分期派息",
  PRINCIPAL_MATURITY: "存单到期还本",
  INTEREST_EXTRA: "存单额外贴息",
  PRINCIPAL_EARLY_WITHDRAW: "提前支取退本",
  INTEREST_EARLY_SETTLE: "提前支取结息"
};

export interface DepositBillPermissions {
  isDepositBill: boolean;
  roleLabel: string;
  allowCopy: boolean;
  allowEdit: boolean;
  allowEditAmount: boolean;
  allowDelete: boolean;
  lockStructuralFields: boolean;
  disableEditReason: string;
  disableDeleteReason: string;
  deleteConfirmHint: string;
}

export function getDepositBillPermissions(
  role?: DepositBillRole | string | null,
  depositId?: number | null
): DepositBillPermissions {
  const isDepositBill = Boolean(role) || depositId != null;
  if (!isDepositBill) {
    return {
      isDepositBill: false,
      roleLabel: "",
      allowCopy: true,
      allowEdit: true,
      allowEditAmount: true,
      allowDelete: true,
      lockStructuralFields: false,
      disableEditReason: "",
      disableDeleteReason: "",
      deleteConfirmHint: ""
    };
  }

  const normalizedRole = (role || "") as DepositBillRole;
  const roleLabel = DEPOSIT_BILL_ROLE_LABELS[normalizedRole] || "存单派生流水";

  if (
    normalizedRole === "INTEREST_PERIODIC" ||
    normalizedRole === "INTEREST_EXTRA"
  ) {
    return {
      isDepositBill: true,
      roleLabel,
      allowCopy: false,
      allowEdit: true,
      allowEditAmount: true,
      allowDelete: true,
      lockStructuralFields: true,
      disableEditReason: "",
      disableDeleteReason: "",
      deleteConfirmHint:
        normalizedRole === "INTEREST_PERIODIC"
          ? "删除该笔存单利息流水后，系统将自动把对应存单期次回退为「待确认」（若为末期利息，还将原子联删同期的到期还本流水并将已到期存单回退为存续中）。确定要删除吗？"
          : "删除该笔额外利息流水后，系统将同步移除存单中的额外利息登记记录并冲回账户余额。确定要删除吗？"
    };
  }

  if (normalizedRole === "PRINCIPAL_MATURITY") {
    return {
      isDepositBill: true,
      roleLabel,
      allowCopy: false,
      allowEdit: false,
      allowEditAmount: false,
      allowDelete: true,
      lockStructuralFields: true,
      disableEditReason:
        "存单到期还本流水受本金总账恒等保护，不可在账单列表直接编辑",
      disableDeleteReason: "",
      deleteConfirmHint:
        "删除到期还本流水将原子联删同期的末期利息流水，并将存单从「已到期」回退为「存续中（末期待确认）」。确定要删除吗？"
    };
  }

  return {
    isDepositBill: true,
    roleLabel,
    allowCopy: false,
    allowEdit: false,
    allowEditAmount: false,
    allowDelete: false,
    lockStructuralFields: true,
    disableEditReason:
      "存单建单本金与提前支取结算流水受总账恒等保护，不可在账单列表直接编辑（干净存单请前往「存单管理」编辑）",
    disableDeleteReason:
      "存单建单本金与提前支取结算流水受账务闭环保护，不可在账单列表单独删除（干净存单请前往「存单管理」执行作废）",
    deleteConfirmHint: ""
  };
}

/**
 * 按关联账户币种推导默认计息日基准（PRD v2.1 §2.2.1）：
 * - USD / EUR -> 3 = Actual/360
 * - HKD / GBP -> 2 = Actual/365
 * - CNY 及其他 -> 1 = 对年对月 (30/360)
 */
export function defaultDayCountByCurrency(
  currencyCode?: string | null
): 1 | 2 | 3 {
  const code = (currencyCode || "CNY").trim().toUpperCase();
  if (code === "USD" || code === "EUR") {
    return 3;
  }
  if (code === "HKD" || code === "GBP") {
    return 2;
  }
  return 1;
}

/**
 * 判断周期付息存单是否设置了与起存日“日”不同的异日固定付息日（如 6 月 15 日起存、每月 20 日固定付息）。
 */
export function isHeterogeneousDepositPayDay(
  interestType?: number | null,
  startDate?: string | null,
  payDay?: number | null
): boolean {
  if (Number(interestType) !== 2 || payDay == null || !startDate) {
    return false;
  }
  const normalizedPayDay = Number(payDay);
  if (
    !Number.isInteger(normalizedPayDay) ||
    normalizedPayDay < 1 ||
    normalizedPayDay > 31
  ) {
    return false;
  }
  const parts = String(startDate).trim().split("-");
  if (parts.length < 3) {
    return false;
  }
  const startDay = Number.parseInt(parts[2], 10);
  if (Number.isNaN(startDay)) {
    return false;
  }
  return normalizedPayDay !== startDay;
}

/**
 * 推导推荐计息日基准：
 * - 当周期付息且自定义固定付息日与起存日“日”不同时，国内商业银行大额/特色存单通行按实际天数 (Actual/360 = 3) 计付；
 * - 其余对日场景按币种惯例推导。
 */
export function resolveRecommendedDayCountType(params: {
  currencyCode?: string | null;
  interestType?: number | null;
  startDate?: string | null;
  payDay?: number | null;
}): 1 | 2 | 3 {
  if (
    isHeterogeneousDepositPayDay(
      params.interestType,
      params.startDate,
      params.payDay
    )
  ) {
    return 3;
  }
  return defaultDayCountByCurrency(params.currencyCode);
}

export const DEPOSIT_STATUS_OPTIONS = [
  { value: 1, label: "存续中", tagType: "primary" as const },
  { value: 2, label: "已到期", tagType: "success" as const },
  { value: 3, label: "已提前支取", tagType: "warning" as const }
];

export const DEPOSIT_FUNDING_MODE_OPTIONS = [
  {
    value: 1,
    label: "从储蓄卡划转新购",
    shortLabel: "新购划转",
    desc: "立即从关联储蓄卡划出本金转入固定存款总账"
  },
  {
    value: 2,
    label: "历史存量存单初始化补录",
    shortLabel: "存量补录",
    desc: "单边调增固定存款总账，不扣减关联储蓄卡当前余额"
  }
];

export const DEPOSIT_DAY_COUNT_OPTIONS = [
  {
    value: 1,
    label: "对年对月 (30/360)",
    desc: "国内银行整存整取默认，按月付息每月金额恒定"
  },
  {
    value: 2,
    label: "Actual/365 (实际天数/365)",
    desc: "港币/英镑定存及互联网理财常用"
  },
  {
    value: 3,
    label: "Actual/360 (实际天数/360)",
    desc: "美元/欧元外币定存及国内银行异日固定付息存单通用"
  }
];

export const DEPOSIT_INTEREST_TYPE_OPTIONS = [
  { value: 1, label: "到期一次性还本付息" },
  { value: 2, label: "周期付息、到期还本" }
];

export const DEPOSIT_PAY_FREQUENCY_OPTIONS = [
  { value: 1, label: "按月付息" },
  { value: 2, label: "按季付息" },
  { value: 3, label: "按半年付息" },
  { value: 4, label: "按年付息" }
];

export const DEPOSIT_TERM_PRESETS = [
  { label: "3个月", months: 3 },
  { label: "6个月", months: 6 },
  { label: "1年 (12个月)", months: 12 },
  { label: "2年 (24个月)", months: 24 },
  { label: "3年 (36个月)", months: 36 },
  { label: "5年 (60个月)", months: 60 }
];

export type SharePrivacyTier = "STANDARD" | "ARCHIVE" | "STRUCTURE";

export type ShareThemeKey = "VERMILION" | "OBSIDIAN" | "TEAL";

export interface ShareThemeTokens {
  key: ShareThemeKey;
  name: string;
  subtitle: string;
  bgStart: string;
  bgEnd: string;
  surfaceBg: string;
  cardBg: string;
  border: string;
  accent: string;
  accentSoft: string;
  stampColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  isDark: boolean;
}

export const SHARE_THEMES: Record<ShareThemeKey, ShareThemeTokens> = {
  VERMILION: {
    key: "VERMILION",
    name: "朱印良楮",
    subtitle: "中式银行存单宣纸质感 · 长辈最易阅读",
    bgStart: "#FAF7F0",
    bgEnd: "#F3EDE0",
    surfaceBg: "#FFFEFA",
    cardBg: "#F7F2E7",
    border: "#D8CBB3",
    accent: "#9E2A2B",
    accentSoft: "rgba(158, 42, 43, 0.10)",
    stampColor: "#B22222",
    textPrimary: "#241C15",
    textSecondary: "#5C5043",
    textMuted: "#8C7D6B",
    isDark: false
  },
  OBSIDIAN: {
    key: "OBSIDIAN",
    name: "流金岁月",
    subtitle: "黑金私人银行财富报告质感",
    bgStart: "#14161A",
    bgEnd: "#1E222B",
    surfaceBg: "#1B1F27",
    cardBg: "#242A35",
    border: "#3D3522",
    accent: "#D4AF37",
    accentSoft: "rgba(212, 175, 55, 0.14)",
    stampColor: "#D4AF37",
    textPrimary: "#F8F5EE",
    textSecondary: "#C8C1B2",
    textMuted: "#8E8778",
    isDark: true
  },
  TEAL: {
    key: "TEAL",
    name: "晴空翠微",
    subtitle: "现代清爽家庭理财清单 · 适配省墨打印",
    bgStart: "#F0FDFA",
    bgEnd: "#F8FAFC",
    surfaceBg: "#FFFFFF",
    cardBg: "#F1F5F9",
    border: "#BAE6FD",
    accent: "#0F766E",
    accentSoft: "rgba(15, 118, 110, 0.10)",
    stampColor: "#0F766E",
    textPrimary: "#0F172A",
    textSecondary: "#334155",
    textMuted: "#64748B",
    isDark: false
  }
};

export function formatShareMoney(
  val: unknown,
  currencyCode: string | undefined,
  privacyTier: SharePrivacyTier
): string {
  if (privacyTier === "STRUCTURE") {
    return "****";
  }
  return formatMoneyByCurrency(val, currencyCode || "CNY");
}

export function formatShareAccountDisplay(
  item: {
    bankAccountName?: string | null;
    bankCardTail4?: string | null;
    bankCardNoFull?: string | null;
  },
  privacyTier: SharePrivacyTier
): string {
  if (privacyTier === "STRUCTURE") {
    return "账户已脱敏";
  }
  const baseName = item.bankAccountName || "关联储蓄账户";
  if (privacyTier === "ARCHIVE") {
    if (item.bankCardNoFull) {
      return `${baseName} (${item.bankCardNoFull})`;
    }
    if (item.bankCardTail4) {
      return `${baseName} (尾号 ${item.bankCardTail4})`;
    }
    return baseName;
  }
  if (item.bankCardTail4) {
    return `${baseName} (尾号 ${item.bankCardTail4})`;
  }
  return baseName;
}

export interface FoldedPosterListResult<T> {
  visibleItems: T[];
  isFolded: boolean;
  foldedCount: number;
  foldedConvertedPrincipal: number;
  foldedExpectedInterest: number;
}

/**
 * 微信防糊图长图折叠（PRD v2.1 §3.2.1）：
 * 当存单笔数 > 10 且开启 `compactPoster`（精简一屏海报）时，仅展示前 8 笔明细并聚合剩余 N 笔。
 */
export function foldShareItemsForPoster<
  T extends {
    convertedPrincipal?: number | string | null;
    totalInterest?: number | string | null;
  }
>(
  items: T[] | undefined | null,
  compactPoster: boolean,
  threshold = 10,
  maxVisible = 8
): FoldedPosterListResult<T> {
  const list = Array.isArray(items) ? items : [];
  if (!compactPoster || list.length <= threshold) {
    return {
      visibleItems: list,
      isFolded: false,
      foldedCount: 0,
      foldedConvertedPrincipal: 0,
      foldedExpectedInterest: 0
    };
  }
  const visibleItems = list.slice(0, maxVisible);
  const rest = list.slice(maxVisible);
  const foldedConvertedPrincipal = rest.reduce(
    (sum, item) => sum + (Number(item.convertedPrincipal) || 0),
    0
  );
  const foldedExpectedInterest = rest.reduce(
    (sum, item) => sum + (Number(item.totalInterest) || 0),
    0
  );
  return {
    visibleItems,
    isFolded: true,
    foldedCount: rest.length,
    foldedConvertedPrincipal,
    foldedExpectedInterest
  };
}
