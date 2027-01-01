/**
 * 单据管理固定契约（C01/C04）前端常量、合法组合矩阵与全中文语义字典。
 *
 * 【工程约束 / 防误报】全平台（Server / Web / App）单据三大类型唯一标准命名：
 * - 1 = 报销单（我先垫付公款/代买 -> 等公司或他人报销回款）
 * - 2 = 债权单（别人欠我：借出本金 -> 收回本金/收到利息）
 * - 3 = 债务单（我欠别人：借入本金 -> 归还本金/支付利息）
 * 严禁改回其他非标准历史称呼，必须全端唯一使用「报销单」「债权单」「债务单」，
 * 且债权单与债务单收支方向绝对不可颠倒；界面严禁裸露任何 UPPER_SNAKE_CASE 英文枚举码。
 */

/** 单据类型 */
export const ORDER_TYPE = {
  EXPENSE_CLAIM: 1,
  LOAN_OUT: 2,
  LOAN_IN: 3
} as const;
export type OrderType = (typeof ORDER_TYPE)[keyof typeof ORDER_TYPE];

export const ORDER_TYPE_OPTIONS: ReadonlyArray<{
  value: OrderType;
  label: string;
}> = [
  { value: ORDER_TYPE.EXPENSE_CLAIM, label: "报销单" },
  { value: ORDER_TYPE.LOAN_OUT, label: "债权单" },
  { value: ORDER_TYPE.LOAN_IN, label: "债务单" }
];

export const ORDER_TYPE_LABELS: Readonly<Record<OrderType, string>> = {
  [ORDER_TYPE.EXPENSE_CLAIM]: "报销单",
  [ORDER_TYPE.LOAN_OUT]: "债权单",
  [ORDER_TYPE.LOAN_IN]: "债务单"
};

/** 兼容旧引用：三大单据类型列表 */
export const ORDER_TYPE_TABS: ReadonlyArray<{
  value: OrderType;
  label: string;
}> = ORDER_TYPE_OPTIONS;

/** 列表页顶部业务分区筛选 Tab（0 代表全部单据，查询时映射为 undefined） */
export type OrderFilterTabValue = 0 | OrderType;
export const ORDER_TYPE_FILTER_TABS: ReadonlyArray<{
  value: OrderFilterTabValue;
  label: string;
}> = [
  { value: 0, label: "全部单据" },
  { value: ORDER_TYPE.EXPENSE_CLAIM, label: "报销单" },
  { value: ORDER_TYPE.LOAN_OUT, label: "债权单" },
  { value: ORDER_TYPE.LOAN_IN, label: "债务单" }
];

/** 单据状态：100草稿 / 200进行中 / 1000已归档 */
export const ORDER_STATUS = {
  DRAFT: 100,
  ONGOING: 200,
  ARCHIVED: 1000
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_STATUS_LABELS: Readonly<Record<number, string>> = {
  1: "草稿",
  2: "进行中",
  3: "待结清",
  4: "已归档",
  [ORDER_STATUS.DRAFT]: "草稿",
  [ORDER_STATUS.ONGOING]: "进行中",
  [ORDER_STATUS.ARCHIVED]: "已归档"
};

export const ORDER_STATUS_OPTIONS: ReadonlyArray<{
  value: OrderStatus;
  label: string;
}> = [
  { value: ORDER_STATUS.ONGOING, label: "进行中" },
  { value: ORDER_STATUS.DRAFT, label: "草稿" },
  { value: ORDER_STATUS.ARCHIVED, label: "已归档" }
];

/** 单据款项性质（后端字段名 orderComponent） */
export const ORDER_COMPONENT = {
  PRINCIPAL: "PRINCIPAL",
  INTEREST: "INTEREST",
  FEE: "FEE",
  WRITE_OFF: "WRITE_OFF"
} as const;
export type OrderComponent =
  (typeof ORDER_COMPONENT)[keyof typeof ORDER_COMPONENT];

/** 结算进度状态 */
export const SETTLEMENT_STATE = {
  EMPTY: "EMPTY",
  UNSETTLED: "UNSETTLED",
  PARTIAL: "PARTIAL",
  SETTLED: "SETTLED",
  REVIEW_REQUIRED: "REVIEW_REQUIRED"
} as const;
export type SettlementState =
  (typeof SETTLEMENT_STATE)[keyof typeof SETTLEMENT_STATE];

export const SETTLEMENT_STATE_LABELS: Readonly<Record<string, string>> = {
  [SETTLEMENT_STATE.EMPTY]: "尚未记账",
  [SETTLEMENT_STATE.UNSETTLED]: "待结清",
  [SETTLEMENT_STATE.PARTIAL]: "部分结清",
  [SETTLEMENT_STATE.SETTLED]: "已结清",
  [SETTLEMENT_STATE.REVIEW_REQUIRED]: "待核对",
  OPEN: "待处理",
  IN_PROGRESS: "进行中",
  CLOSED: "已归档",
  RECONCILED: "已核对"
};

/** 核对状态 */
export const RECONCILIATION_STATUS = {
  READY: "READY",
  REVIEW_REQUIRED: "REVIEW_REQUIRED"
} as const;
export type ReconciliationStatus =
  (typeof RECONCILIATION_STATUS)[keyof typeof RECONCILIATION_STATUS];

export const RECONCILIATION_STATUS_LABELS: Readonly<Record<string, string>> = {
  [RECONCILIATION_STATUS.READY]: "已核对",
  [RECONCILIATION_STATUS.REVIEW_REQUIRED]: "待核对"
};

/** 历史单据核对问题代码中文映射（覆盖后端 FinanceOrderReconciliationIssueEnum 全量枚举） */
export const RECONCILIATION_ISSUE_LABELS: Readonly<Record<string, string>> = {
  BACKFILL_FAILED: "历史金额回填未完成",
  UNKNOWN_ORDER_TYPE: "单据类型待识别",
  UNKNOWN_STATUS: "历史单据状态待识别",
  CROSS_BOOK: "存在跨账本关联流水",
  UNKNOWN_LEDGER_VERSION: "历史流水账本版本待确认",
  UNKNOWN_COMPONENT: "流水款项性质待确认",
  UNKNOWN_BILL_TYPE: "流水收支类型待识别",
  AMOUNT_INVALID: "流水金额异常",
  TRADE_TIME_MISSING: "流水缺少交易时间",
  TRANSFER_ACCOUNT_INVALID: "转账关联账户异常",
  ACCOUNT_MISSING: "现金流水缺少关联账户",
  CURRENCY_MISMATCH: "流水账户币种与单据不一致",
  CLAIM_LEGACY_TYPE_UNKNOWN: "历史报销流水类型待人工确认",
  LEGACY_LOAN_ISOLATED: "历史借贷流水需核对账户余额影响",
  CALCULATION_INVALID: "单据汇总金额待重新核对",
  CLOSED_NOT_SETTLED: "已归档单据仍存在未结清余额",
  ENTRY_AFTER_CLOSE: "单据归档时间后仍有关联流水",
  ORPHAN_ORDER: "关联单据不存在（历史孤立流水）"
};

/** 审计动作中文映射（覆盖后端 FinanceOrderAuditActionEnum 与分录动作全量枚举） */
export const AUDIT_ACTION_LABELS: Readonly<Record<string, string>> = {
  CREATE: "创建单据",
  MODIFY: "修改单据信息",
  USING: "启用单据",
  INCLUDE: "设为计入统计",
  EXCLUDE: "设为不计入统计",
  CLOSE: "归档单据",
  REOPEN: "重开单据",
  REMOVE: "删除空单据",
  RECONCILE: "系统自动核对",
  RECONCILE_CONFIRM: "人工确认核对",
  ADD: "新增关联流水",
  ADD_ENTRY: "新增关联流水",
  ENTRY_ADD: "新增关联流水",
  MODIFY_ENTRY: "修改关联流水",
  ENTRY_MODIFY: "修改关联流水",
  CONFIRM: "确认关联流水",
  ENTRY_CONFIRM: "确认关联流水",
  UNCONFIRM: "取消确认流水",
  ENTRY_UNCONFIRM: "取消确认流水",
  VOID: "作废关联流水",
  ENTRY_VOID: "作废关联流水",
  RESTORE: "恢复作废流水",
  ENTRY_RESTORE: "恢复作废流水",
  BACKFILL: "历史安全回填"
};

/** 详情与列表记账动作 */
export const ENTRY_ACTION = {
  ADVANCE: "ADVANCE",
  REIMBURSE: "REIMBURSE",
  LOAN_OUT: "LOAN_OUT",
  LOAN_RECOVER: "LOAN_RECOVER",
  LOAN_IN: "LOAN_IN",
  LOAN_REPAY: "LOAN_REPAY",
  INTEREST_IN: "INTEREST_IN",
  INTEREST_OUT: "INTEREST_OUT",
  FEE: "FEE",
  WRITE_OFF: "WRITE_OFF"
} as const;
export type EntryAction = (typeof ENTRY_ACTION)[keyof typeof ENTRY_ACTION];

/** 单据类型大白话指标文案、适用场景与双向快捷记账映射 */
export const ORDER_TYPE_META: Readonly<
  Record<
    OrderType,
    {
      label: string;
      scenarioHint: string;
      pendingLabel: string;
      issuedLabel: string;
      settledLabel: string;
      extraKpiLabel: string;
      progressLabel: string;
      issueAction: EntryAction;
      settleAction: EntryAction;
      quickIssueLabel: string;
      quickSettleLabel: string;
      writeOffText: string;
      writeOffImpact: string;
      tagType: "primary" | "success" | "warning";
    }
  >
> = {
  [ORDER_TYPE.EXPENSE_CLAIM]: {
    label: "报销单",
    scenarioHint: "先垫付公款或代他人付款，后续等报销回款",
    pendingLabel: "待报销金额",
    issuedLabel: "累计垫付",
    settledLabel: "已报销回款",
    extraKpiLabel: "报销差额/损益",
    progressLabel: "报销回款进度",
    issueAction: ENTRY_ACTION.ADVANCE,
    settleAction: ENTRY_ACTION.REIMBURSE,
    quickIssueLabel: "+ 记垫付支出",
    quickSettleLabel: "+ 记报销回款",
    writeOffText: "转为自付",
    writeOffImpact: "剩余待报销金额将转为个人支出核销结清",
    tagType: "primary"
  },
  [ORDER_TYPE.LOAN_OUT]: {
    label: "债权单",
    scenarioHint: "钱借给别人或应收款项（别人欠我），后续收回本息",
    pendingLabel: "待收回本金",
    issuedLabel: "累计借出",
    settledLabel: "已收回本金",
    extraKpiLabel: "利息与净收益",
    progressLabel: "本金回款进度",
    issueAction: ENTRY_ACTION.LOAN_OUT,
    settleAction: ENTRY_ACTION.LOAN_RECOVER,
    quickIssueLabel: "+ 记借出本金",
    quickSettleLabel: "+ 记收回本金",
    writeOffText: "坏账冲销",
    writeOffImpact: "剩余待收回本金将确认为坏账损失支出",
    tagType: "success"
  },
  [ORDER_TYPE.LOAN_IN]: {
    label: "债务单",
    scenarioHint: "向别人借入资金或应付款项（我欠别人），后续归还本息",
    pendingLabel: "待归还本金",
    issuedLabel: "累计借入",
    settledLabel: "已归还本金",
    extraKpiLabel: "利息与手续费支出",
    progressLabel: "本金还款进度",
    issueAction: ENTRY_ACTION.LOAN_IN,
    settleAction: ENTRY_ACTION.LOAN_REPAY,
    quickIssueLabel: "+ 记借入本金",
    quickSettleLabel: "+ 记归还本金",
    writeOffText: "债务减免",
    writeOffImpact: "对方免除还款的剩余本金将确认为减免收益",
    tagType: "warning"
  }
};

/** 双向快捷记账按钮元数据 */
export const QUICK_ENTRY_ACTIONS_BY_TYPE: Readonly<
  Record<
    OrderType,
    {
      issue: { action: EntryAction; label: string };
      settle: { action: EntryAction; label: string };
    }
  >
> = {
  [ORDER_TYPE.EXPENSE_CLAIM]: {
    issue: { action: ENTRY_ACTION.ADVANCE, label: "+ 记垫付支出" },
    settle: { action: ENTRY_ACTION.REIMBURSE, label: "+ 记报销回款" }
  },
  [ORDER_TYPE.LOAN_OUT]: {
    issue: { action: ENTRY_ACTION.LOAN_OUT, label: "+ 记借出本金" },
    settle: { action: ENTRY_ACTION.LOAN_RECOVER, label: "+ 记收回本金" }
  },
  [ORDER_TYPE.LOAN_IN]: {
    issue: { action: ENTRY_ACTION.LOAN_IN, label: "+ 记借入本金" },
    settle: { action: ENTRY_ACTION.LOAN_REPAY, label: "+ 记归还本金" }
  }
};

/** 详情主动作到流水类型/款项性质的固定映射 */
export const ENTRY_ACTION_META: Readonly<
  Record<
    EntryAction,
    { billType: number; component: OrderComponent; label: string }
  >
> = {
  ADVANCE: {
    billType: 7,
    component: ORDER_COMPONENT.PRINCIPAL,
    label: "记垫付支出"
  },
  REIMBURSE: {
    billType: 8,
    component: ORDER_COMPONENT.PRINCIPAL,
    label: "记报销回款"
  },
  LOAN_OUT: {
    billType: 9,
    component: ORDER_COMPONENT.PRINCIPAL,
    label: "记借出本金"
  },
  LOAN_RECOVER: {
    billType: 10,
    component: ORDER_COMPONENT.PRINCIPAL,
    label: "记收回本金"
  },
  LOAN_IN: {
    billType: 11,
    component: ORDER_COMPONENT.PRINCIPAL,
    label: "记借入本金"
  },
  LOAN_REPAY: {
    billType: 12,
    component: ORDER_COMPONENT.PRINCIPAL,
    label: "记归还本金"
  },
  INTEREST_IN: {
    billType: 2,
    component: ORDER_COMPONENT.INTEREST,
    label: "记利息收入"
  },
  INTEREST_OUT: {
    billType: 1,
    component: ORDER_COMPONENT.INTEREST,
    label: "记利息支出"
  },
  FEE: {
    billType: 1,
    component: ORDER_COMPONENT.FEE,
    label: "记手续费"
  },
  WRITE_OFF: {
    billType: 1,
    component: ORDER_COMPONENT.WRITE_OFF,
    label: "差额冲销"
  }
};

/** 单据关联流水类型（7-12） */
export const ORDER_LINKED_BILL_TYPE = {
  ADVANCE: 7,
  REIMBURSE: 8,
  LOAN_OUT: 9,
  LOAN_RECOVER: 10,
  LOAN_IN: 11,
  LOAN_REPAY: 12
} as const;
export type OrderLinkedBillType =
  (typeof ORDER_LINKED_BILL_TYPE)[keyof typeof ORDER_LINKED_BILL_TYPE];

export const ORDER_LINKED_BILL_TYPES: ReadonlyArray<number> = [
  ORDER_LINKED_BILL_TYPE.ADVANCE,
  ORDER_LINKED_BILL_TYPE.REIMBURSE,
  ORDER_LINKED_BILL_TYPE.LOAN_OUT,
  ORDER_LINKED_BILL_TYPE.LOAN_RECOVER,
  ORDER_LINKED_BILL_TYPE.LOAN_IN,
  ORDER_LINKED_BILL_TYPE.LOAN_REPAY
];

/** 通用表单仅「金额+账户+单据+日期」的本金类流水类型 */
export const MINIMAL_PRINCIPAL_BILL_TYPES: ReadonlyArray<number> = [
  ORDER_LINKED_BILL_TYPE.LOAN_OUT,
  ORDER_LINKED_BILL_TYPE.LOAN_RECOVER,
  ORDER_LINKED_BILL_TYPE.LOAN_IN,
  ORDER_LINKED_BILL_TYPE.LOAN_REPAY
];

/** 结算类流水（结算金额不得超过待结清金额） */
export const SETTLE_BILL_TYPES: ReadonlyArray<number> = [
  ORDER_LINKED_BILL_TYPE.REIMBURSE,
  ORDER_LINKED_BILL_TYPE.LOAN_RECOVER,
  ORDER_LINKED_BILL_TYPE.LOAN_REPAY
];

/** 关联原支出账单的退款类型枚举值（v1.9.3 红字冲销引擎） */
export const BILL_TYPE_REFUND = 13;

/** 流水类型标签（含旧类型与 v1.9.3 退款，列表/筛选/表单共用） */
export const BILL_TYPE_LABELS: Readonly<Record<number, string>> = {
  1: "支出",
  2: "收入",
  3: "转账",
  4: "余额调整",
  7: "垫付",
  8: "报销到账",
  9: "借出",
  10: "收回本金",
  11: "借入",
  12: "归还本金",
  [BILL_TYPE_REFUND]: "退款"
};

/** 列表/筛选/表单共用的类型选项；不在列表中的未知类型不得回退为支出 */
export const BILL_TYPE_OPTIONS: ReadonlyArray<{
  value: number;
  label: string;
}> = Object.entries(BILL_TYPE_LABELS).map(([value, label]) => ({
  value: Number(value),
  label
}));

export function isOrderLinkedBillType(
  billType?: number | null
): billType is OrderLinkedBillType {
  return billType != null && ORDER_LINKED_BILL_TYPES.includes(billType);
}

export function isMinimalPrincipalBillType(billType?: number | null): boolean {
  return billType != null && MINIMAL_PRINCIPAL_BILL_TYPES.includes(billType);
}

export function isSettleBillType(billType?: number | null): boolean {
  return billType != null && SETTLE_BILL_TYPES.includes(billType);
}

/**
 * 现金方向：-1 支出账户可用性（canExpense），+1 收入/退款回冲（canIncome）。
 * 转账/余额调整/非现金冲销返回 0。
 */
export function getCashDirection(
  billType?: number | null,
  component?: OrderComponent | string | null
): -1 | 0 | 1 {
  if (component === ORDER_COMPONENT.WRITE_OFF) return 0;
  if (
    billType === 1 ||
    billType === ORDER_LINKED_BILL_TYPE.ADVANCE ||
    billType === ORDER_LINKED_BILL_TYPE.LOAN_OUT ||
    billType === ORDER_LINKED_BILL_TYPE.LOAN_REPAY
  ) {
    return -1;
  }
  if (
    billType === 2 ||
    billType === BILL_TYPE_REFUND ||
    billType === ORDER_LINKED_BILL_TYPE.REIMBURSE ||
    billType === ORDER_LINKED_BILL_TYPE.LOAN_RECOVER ||
    billType === ORDER_LINKED_BILL_TYPE.LOAN_IN
  ) {
    return 1;
  }
  return 0;
}

/** 各单据类型的本金类形成/结算流水类型 */
export function getPrincipalBillTypes(orderType: OrderType): {
  issue: OrderLinkedBillType;
  settle: OrderLinkedBillType;
} {
  switch (orderType) {
    case ORDER_TYPE.EXPENSE_CLAIM:
      return {
        issue: ORDER_LINKED_BILL_TYPE.ADVANCE,
        settle: ORDER_LINKED_BILL_TYPE.REIMBURSE
      };
    case ORDER_TYPE.LOAN_OUT:
      return {
        issue: ORDER_LINKED_BILL_TYPE.LOAN_OUT,
        settle: ORDER_LINKED_BILL_TYPE.LOAN_RECOVER
      };
    case ORDER_TYPE.LOAN_IN:
      return {
        issue: ORDER_LINKED_BILL_TYPE.LOAN_IN,
        settle: ORDER_LINKED_BILL_TYPE.LOAN_REPAY
      };
  }
}

/** C04 合法组合白名单 */
const LEGAL_ACTION_MATRIX: ReadonlyArray<{
  orderTypes: ReadonlyArray<OrderType>;
  component: OrderComponent;
  billTypes: ReadonlyArray<number>;
}> = [
  { orderTypes: [1], component: "PRINCIPAL", billTypes: [7, 8] },
  { orderTypes: [2], component: "PRINCIPAL", billTypes: [9, 10] },
  { orderTypes: [3], component: "PRINCIPAL", billTypes: [11, 12] },
  { orderTypes: [2], component: "INTEREST", billTypes: [2] },
  { orderTypes: [3], component: "INTEREST", billTypes: [1] },
  { orderTypes: [1, 2, 3], component: "FEE", billTypes: [1] },
  { orderTypes: [1, 2], component: "WRITE_OFF", billTypes: [1] },
  { orderTypes: [3], component: "WRITE_OFF", billTypes: [2] }
];

export function isLegalOrderAction(
  orderType: OrderType | null | undefined,
  billType: number | null | undefined,
  component?: OrderComponent | null
): boolean {
  if (orderType == null || billType == null) return false;
  const normalizedComponent =
    component ??
    (isOrderLinkedBillType(billType) ? ORDER_COMPONENT.PRINCIPAL : null);
  if (normalizedComponent == null) return false;
  return LEGAL_ACTION_MATRIX.some(
    rule =>
      rule.orderTypes.includes(orderType) &&
      rule.component === normalizedComponent &&
      rule.billTypes.includes(billType)
  );
}

export function isAccessoryComponent(
  component?: OrderComponent | null
): boolean {
  return (
    component === ORDER_COMPONENT.INTEREST ||
    component === ORDER_COMPONENT.FEE ||
    component === ORDER_COMPONENT.WRITE_OFF
  );
}

/**
 * 关联流水「款项性质」业务化中文标签与色彩映射：
 * - 显式携带 orderComponent 时，结合单据类型与流水类型映射为精准中文财务词条；
 * - 历史迁移流水 orderComponent 为空时，按「单据类型 + 资金方向」智能推导并标记 inferred=true，告别满屏 "-"。
 */
export interface OrderComponentDisplay {
  label: string;
  tagType: "primary" | "success" | "warning" | "info" | "danger";
  inferred: boolean;
}

export function resolveOrderComponentDisplay(params: {
  orderType?: OrderType | number | null;
  orderComponent?: string | null;
  billType?: number | null;
}): OrderComponentDisplay {
  const { orderType, orderComponent, billType } = params;
  const normalizedComp = orderComponent?.trim() || "";

  if (normalizedComp === ORDER_COMPONENT.PRINCIPAL) {
    if (orderType === ORDER_TYPE.EXPENSE_CLAIM) {
      return billType === ORDER_LINKED_BILL_TYPE.REIMBURSE || billType === 2
        ? { label: "报销回款", tagType: "success", inferred: false }
        : { label: "垫付支出", tagType: "warning", inferred: false };
    }
    if (orderType === ORDER_TYPE.LOAN_OUT) {
      return billType === ORDER_LINKED_BILL_TYPE.LOAN_RECOVER || billType === 2
        ? { label: "收回本金", tagType: "success", inferred: false }
        : { label: "借出本金", tagType: "primary", inferred: false };
    }
    if (orderType === ORDER_TYPE.LOAN_IN) {
      return billType === ORDER_LINKED_BILL_TYPE.LOAN_REPAY || billType === 1
        ? { label: "归还本金", tagType: "primary", inferred: false }
        : { label: "借入本金", tagType: "warning", inferred: false };
    }
    const byBillType: Record<
      number,
      { label: string; tagType: "primary" | "success" | "warning" }
    > = {
      7: { label: "垫付支出", tagType: "warning" },
      8: { label: "报销回款", tagType: "success" },
      9: { label: "借出本金", tagType: "primary" },
      10: { label: "收回本金", tagType: "success" },
      11: { label: "借入本金", tagType: "warning" },
      12: { label: "归还本金", tagType: "primary" }
    };
    if (billType != null && byBillType[billType]) {
      return { ...byBillType[billType], inferred: false };
    }
    return { label: "本金往来", tagType: "primary", inferred: false };
  }

  if (normalizedComp === ORDER_COMPONENT.INTEREST) {
    const isIncome =
      orderType === ORDER_TYPE.LOAN_OUT ||
      getCashDirection(billType, normalizedComp) === 1;
    return isIncome
      ? { label: "利息收入", tagType: "success", inferred: false }
      : { label: "利息支出", tagType: "warning", inferred: false };
  }

  if (normalizedComp === ORDER_COMPONENT.FEE) {
    return { label: "手续费", tagType: "info", inferred: false };
  }

  if (normalizedComp === ORDER_COMPONENT.WRITE_OFF) {
    if (orderType === ORDER_TYPE.LOAN_OUT) {
      return { label: "坏账冲销", tagType: "danger", inferred: false };
    }
    if (orderType === ORDER_TYPE.LOAN_IN) {
      return { label: "债务减免", tagType: "danger", inferred: false };
    }
    return { label: "差额冲销", tagType: "danger", inferred: false };
  }

  // 历史迁移流水 orderComponent 为空或未知：按单据类型 + 资金方向智能推导并标记「默认推导」
  const dir = getCashDirection(billType, null);
  if (orderType === ORDER_TYPE.EXPENSE_CLAIM) {
    return dir === 1
      ? { label: "报销回款", tagType: "success", inferred: true }
      : { label: "垫付支出", tagType: "warning", inferred: true };
  }
  if (orderType === ORDER_TYPE.LOAN_OUT) {
    return dir === 1
      ? { label: "收回款项", tagType: "success", inferred: true }
      : { label: "借出款项", tagType: "primary", inferred: true };
  }
  if (orderType === ORDER_TYPE.LOAN_IN) {
    return dir === -1
      ? { label: "归还款项", tagType: "primary", inferred: true }
      : { label: "借入款项", tagType: "warning", inferred: true };
  }
  if (dir === 1) {
    return { label: "回款流入", tagType: "success", inferred: true };
  }
  if (dir === -1) {
    return { label: "支出流出", tagType: "warning", inferred: true };
  }
  return { label: "历史关联款项", tagType: "info", inferred: true };
}

/** 消除任意文本中裸露的 UPPER_SNAKE_CASE 英文枚举码 */
const ALL_ENUM_CODE_LABELS: Readonly<Record<string, string>> = {
  ...RECONCILIATION_STATUS_LABELS,
  ...SETTLEMENT_STATE_LABELS,
  ...RECONCILIATION_ISSUE_LABELS,
  ...AUDIT_ACTION_LABELS,
  PRINCIPAL: "本金",
  INTEREST: "利息",
  FEE: "手续费",
  WRITE_OFF: "差额冲销",
  EXPENSE_CLAIM: "报销单",
  LOAN_OUT: "债权单",
  LOAN_IN: "债务单",
  ACTIVE: "有效",
  VOIDED: "已作废"
};

export function sanitizeRawEnumLeak(
  text: string | null | undefined,
  fallback = "-"
): string {
  if (!text || !text.trim()) return fallback;
  const trimmed = text.trim();
  if (ALL_ENUM_CODE_LABELS[trimmed]) {
    return ALL_ENUM_CODE_LABELS[trimmed];
  }
  return trimmed.replace(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, token => {
    return ALL_ENUM_CODE_LABELS[token] ?? "待人工核对项";
  });
}

export function translateReconciliationIssue(code?: string | null): string {
  if (!code) return "历史账目待核对";
  const key = code.trim();
  return (
    RECONCILIATION_ISSUE_LABELS[key] ??
    ALL_ENUM_CODE_LABELS[key] ??
    "历史账目待人工核对"
  );
}

export function translateAuditAction(action?: string | null): string {
  if (!action) return "记录变更";
  const key = action.trim();
  return (
    AUDIT_ACTION_LABELS[key] ??
    ALL_ENUM_CODE_LABELS[key] ??
    sanitizeRawEnumLeak(key, "单据变更")
  );
}

export function translateOrderTypeLabel(
  type?: number | null,
  fallbackDesc?: string | null
): string {
  if (type === ORDER_TYPE.EXPENSE_CLAIM) return "报销单";
  if (type === ORDER_TYPE.LOAN_OUT) return "债权单";
  if (type === ORDER_TYPE.LOAN_IN) return "债务单";
  if (fallbackDesc && fallbackDesc.includes("报销")) return "报销单";
  return sanitizeRawEnumLeak(fallbackDesc, "单据");
}

export function translateReadOnlyReason(
  readOnlyReason?: string | null,
  reconciliationNote?: string | null
): string {
  const raw = readOnlyReason?.trim() || "";
  if (!raw || raw === RECONCILIATION_STATUS.REVIEW_REQUIRED) {
    const noteText = reconciliationNote?.trim()
      ? `（原因：${sanitizeRawEnumLeak(reconciliationNote)}）`
      : "";
    return `该单据存在待核对的关联流水或历史迁移账目${noteText}，请核对下方流水明细后点击「一键确认核对」解除只读保护。`;
  }
  return sanitizeRawEnumLeak(raw, "当前单据处于只读状态");
}

const AUDIT_FIELD_LABELS: Readonly<Record<string, string>> = {
  orderId: "单据编号",
  bookId: "账本编号",
  billId: "流水编号",
  title: "标题",
  type: "单据类型",
  status: "单据状态",
  counterpartyId: "交易对象ID",
  counterpartyName: "交易对象",
  currencyCode: "币种",
  dueDate: "到期日",
  submitTime: "提交时间",
  closeTime: "归档时间",
  remark: "备注",
  version: "版本号",
  reconciliationStatus: "核对状态",
  reconciliationNote: "核对说明",
  outAmount: "流出总额",
  inAmount: "流入总额",
  issuedAmount: "累计发生",
  settledAmount: "已结清",
  adjustedAmount: "差额冲销",
  pendingAmount: "待结清",
  amount: "金额",
  billType: "流水类型",
  orderComponent: "款项性质",
  accountId: "账户编号",
  accountName: "账户",
  tradeTime: "交易时间",
  confirm: "已确认",
  include: "计入统计",
  recycleBin: "已作废"
};

function formatAuditFieldValue(key: string, val: unknown): string {
  if (val == null || val === "") return "空";
  if (typeof val === "boolean") return val ? "是" : "否";
  if (key === "type" && typeof val === "number") {
    return ORDER_TYPE_LABELS[val as OrderType] ?? String(val);
  }
  if (key === "status" && typeof val === "number") {
    return ORDER_STATUS_LABELS[val] ?? String(val);
  }
  if (key === "billType" && typeof val === "number") {
    return BILL_TYPE_LABELS[val] ?? String(val);
  }
  if (typeof val === "string") {
    return sanitizeRawEnumLeak(val, "空");
  }
  if (typeof val === "object") {
    return sanitizeRawEnumLeak(JSON.stringify(val), "-");
  }
  return String(val);
}

/** 将审计快照 JSON 格式化为中文可读摘要，杜绝直接倾倒原始英文枚举键值 */
export function formatAuditSnapshotText(rawJson?: string | null): string {
  if (!rawJson || !rawJson.trim()) return "-";
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return sanitizeRawEnumLeak(rawJson, "-");
    }
    const entries = Object.entries(parsed as Record<string, unknown>).filter(
      ([, v]) => v !== null && v !== undefined && v !== ""
    );
    if (entries.length === 0) return "-";
    return entries
      .map(([k, v]) => {
        const label = AUDIT_FIELD_LABELS[k] ?? k;
        return `${label}：${formatAuditFieldValue(k, v)}`;
      })
      .join("；");
  } catch {
    return sanitizeRawEnumLeak(rawJson, "-");
  }
}
