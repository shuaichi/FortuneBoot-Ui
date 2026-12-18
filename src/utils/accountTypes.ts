/**
 * 账户类型公共常量（一处定义，页面/表单/回收站/图标全部引用，禁止裸写数字）。
 * 5=固定存款：存单账户由建单自动生成，不出现在新建账户表单。
 */
export const ACCOUNT_TYPE = {
  CURRENT: 1,
  CREDIT: 2,
  ASSET: 3,
  LOAN: 4,
  DEPOSIT: 5
} as const;

export const ACCOUNT_TYPE_LABELS: Record<number, string> = {
  [ACCOUNT_TYPE.CURRENT]: "活期",
  [ACCOUNT_TYPE.CREDIT]: "信用",
  [ACCOUNT_TYPE.ASSET]: "资产",
  [ACCOUNT_TYPE.LOAN]: "贷款",
  [ACCOUNT_TYPE.DEPOSIT]: "固定存款"
};

export interface AccountTypeOption {
  value: number;
  label: string;
}

/** 下拉/列表用的全部选项（含固定存款） */
export const ACCOUNT_TYPE_OPTIONS: AccountTypeOption[] = Object.entries(
  ACCOUNT_TYPE_LABELS
).map(([value, label]) => ({ value: Number(value), label }));

/** 新建账户可选类型：不含固定存款（只由建单生成） */
export const ACCOUNT_TYPE_CREATE_OPTIONS: AccountTypeOption[] =
  ACCOUNT_TYPE_OPTIONS.filter(o => o.value !== ACCOUNT_TYPE.DEPOSIT);

export const ACCOUNT_TYPE_DEFAULT_ICON: Record<number, string> = {
  [ACCOUNT_TYPE.CURRENT]: "ep:wallet",
  [ACCOUNT_TYPE.CREDIT]: "ep:credit-card",
  [ACCOUNT_TYPE.ASSET]: "ep:coin",
  [ACCOUNT_TYPE.LOAN]: "ep:money",
  [ACCOUNT_TYPE.DEPOSIT]: "ep:files"
};

export const ACCOUNT_FALLBACK_ICON = "ep:credit-card";

export function getAccountTypeLabel(type?: number | null): string {
  if (type == null) return "未知";
  return ACCOUNT_TYPE_LABELS[type] ?? "未知";
}
