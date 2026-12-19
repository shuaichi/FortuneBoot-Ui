import { http } from "@/utils/http";
import type { BillVo } from "@/api/fortune/bill";

/** 确认到账开放窗口：付息日前 N 天起可确认（与后端 DepositConstants 一致） */
export const CONFIRM_WINDOW_DAYS = 7;

/** 存单状态 */
export const DEPOSIT_STATUS = {
  ACTIVE: 1,
  MATURED: 2,
  EARLY_WITHDRAWN: 3
} as const;

/** 付息方式 */
export const INTEREST_TYPE = {
  MATURITY: 1,
  PERIODIC: 2
} as const;

/** 付息频率 */
export const PAY_FREQUENCY = {
  MONTHLY: 1,
  QUARTERLY: 2,
  YEARLY: 3
} as const;

/** 期次状态 */
export const INSTALLMENT_STATUS = {
  PENDING: 1,
  CONFIRMED: 2,
  VOIDED: 3
} as const;

/** 提醒类型 */
export const REMINDER_TYPE = {
  INTEREST: 1,
  FINAL: 2,
  ONE_TIME: 3
} as const;

export const DEPOSIT_STATUS_LABELS: Record<number, string> = {
  [DEPOSIT_STATUS.ACTIVE]: "存续中",
  [DEPOSIT_STATUS.MATURED]: "已到期结清",
  [DEPOSIT_STATUS.EARLY_WITHDRAWN]: "已提前支取"
};

export const INTEREST_TYPE_LABELS: Record<number, string> = {
  [INTEREST_TYPE.MATURITY]: "到期一次还本付息",
  [INTEREST_TYPE.PERIODIC]: "按期付息"
};

export const PAY_FREQUENCY_LABELS: Record<number, string> = {
  [PAY_FREQUENCY.MONTHLY]: "按月",
  [PAY_FREQUENCY.QUARTERLY]: "按季",
  [PAY_FREQUENCY.YEARLY]: "按年"
};

export const REMINDER_TYPE_LABELS: Record<number, string> = {
  [REMINDER_TYPE.INTEREST]: "按期利息",
  [REMINDER_TYPE.FINAL]: "末期还本付息",
  [REMINDER_TYPE.ONE_TIME]: "到期一次还本付息"
};

export interface AddDepositCommand {
  bookId: number;
  requestId?: string;
  depositName?: string;
  bankAccountId: number;
  principal: number;
  annualRate: number;
  startDate: string;
  termMonths: number;
  interestType: number;
  payFrequency?: number;
  payDay?: number;
  remark?: string;
}

/** 编辑存单入参（档1干净单全字段；档2仅名称/备注） */
export interface ModifyDepositCommand {
  bookId: number;
  depositId: number;
  depositName: string;
  bankAccountId: number;
  principal: number;
  annualRate: number;
  startDate: string;
  termMonths: number;
  interestType: number;
  payFrequency?: number;
  payDay?: number;
  remark?: string;
}

/** 派息计划预览入参（与建单计息部分一致，无 requestId/银行卡/名称） */
export interface PreviewScheduleCommand {
  bookId: number;
  principal: number;
  annualRate: number;
  startDate: string;
  termMonths: number;
  interestType: number;
  payFrequency?: number;
  payDay?: number;
}

export interface SchedulePreviewInstallment {
  seq: number;
  periodStart: string;
  dueDate: string;
  days: number;
  interestAmount: number;
  principalAmount: number;
}

export interface SchedulePreviewVo {
  maturityDate: string;
  installmentCount: number;
  totalInterest: number;
  installments: SchedulePreviewInstallment[];
}

export interface DepositQuery {
  bookId: number;
  status?: number;
  pageNum?: number;
  pageSize?: number;
}

export interface InstallmentVo {
  installmentId: number;
  seq: number;
  periodStart: string;
  dueDate: string;
  days: number;
  /** 计划利息（建单值，不随账单改） */
  interestAmount: number;
  /** 派生流水实际金额（未确认为 null） */
  actualAmount?: number | null;
  principalAmount: number;
  status: number;
  statusDesc: string;
  confirmDate?: string;
  interestBillId?: number;
  principalBillId?: number;
  accountName?: string;
  tradeTime?: string;
  remark?: string;
  fileNames?: string[];
  /** 派生流水完整账单（供账单编辑弹窗直接回显） */
  bill?: BillVo | null;
}

export interface ExtraVo {
  extraId: number;
  billId?: number;
  amount: number;
  receivedDate: string;
  accountId?: number;
  accountName?: string;
  remark?: string;
  fileNames?: string[];
  /** 派生流水完整账单（供账单编辑弹窗直接回显） */
  bill?: BillVo | null;
}

export interface DepositListVo {
  depositId: number;
  depositName: string;
  status: number;
  statusDesc: string;
  principal: number;
  annualRate: number;
  startDate: string;
  maturityDate: string;
  termMonths: number;
  installmentCount: number;
  totalInterest: number;
  receivedInterest: number;
  remainingInstallmentCount: number;
  nextDueDate?: string | null;
}

export interface DepositDetailVo extends DepositListVo {
  currencyCode?: string;
  bankAccountId: number;
  bankAccountName?: string;
  depositAccountId?: number;
  payFrequency?: number;
  payDay?: number;
  nextInterestAmount?: number | null;
  maturityPrincipal: number;
  /** 存单备注（编辑回显） */
  remark?: string;
  heldDays: number;
  remainingDays: number;
  installments: InstallmentVo[];
  extras: ExtraVo[];
}

export interface ConfirmInstallmentCommand {
  bookId: number;
  depositId: number;
  installmentId: number;
  confirmDate?: string;
}

export interface AddExtraInterestCommand {
  bookId: number;
  depositId: number;
  amount: number;
  receivedDate?: string;
  accountId?: number;
  remark?: string;
}

export interface RemoveInstallmentCommand {
  bookId: number;
  depositId: number;
  installmentId: number;
}

export interface RemoveExtraCommand {
  bookId: number;
  depositId: number;
  extraId: number;
}

export interface EarlyWithdrawCommand {
  bookId: number;
  depositId: number;
  withdrawDate?: string;
  demandAnnualRate?: number;
  recoverPaidInterest: boolean;
}

export interface EarlyWithdrawPreviewVo {
  heldDays: number;
  plannedTotalInterest: number;
  demandInterest: number;
  lossInterest: number;
  paidInterest: number;
  recoverAmount: number;
  actualReceipt: number;
}

export interface DepositReminderVo {
  depositId: number;
  depositName: string;
  installmentId: number;
  reminderType: number;
  reminderTypeDesc: string;
  dueDate: string;
  overdueDays: number;
  /** 距付息日还有几天（>0=提前到账） */
  earlyDays: number;
  interestAmount: number;
  principalAmount: number;
  totalAmount: number;
  /** 后端已拼好的中文文案，直接展示，不要前端再拼。 */
  text: string;
}

const BASE = "/fortune/deposit";

export const addDeposit = (command: AddDepositCommand) =>
  http.request("post", `${BASE}/add`, { data: command });

/** 编辑存单：返回最新详情 */
export const modifyDeposit = (command: ModifyDepositCommand) =>
  http.request("post", `${BASE}/modify`, { data: command });

export const getDepositPage = (query: DepositQuery) =>
  http.request("get", `${BASE}/getPage`, { params: query });

/** detail 是两段路径：bookId + depositId，后端会校验归属，缺 bookId 会 33001。 */
export const getDepositDetail = (bookId: number, depositId: number) =>
  http.request("get", `${BASE}/${bookId}/${depositId}`);

/** 派息计划预览：只读不落库，数字与保存后详情逐字段一致 */
export const previewSchedule = (command: PreviewScheduleCommand) =>
  http.request("post", `${BASE}/previewSchedule`, { data: command });

export const confirmInstallment = (command: ConfirmInstallmentCommand) =>
  http.request("post", `${BASE}/confirmInstallment`, { data: command });

/** 删除某期已确认的派生流水（期次回到待收，可重新确认） */
export const removeInstallmentConfirm = (command: RemoveInstallmentCommand) =>
  http.request("post", `${BASE}/removeInstallmentConfirm`, { data: command });

/** 删除一笔额外利息 */
export const removeExtraInterest = (command: RemoveExtraCommand) =>
  http.request("post", `${BASE}/removeExtraInterest`, { data: command });

/** 额外利息：multipart（data JSON + files 附件），与账单 addBill 同构 */
export const addExtraInterest = (formData: FormData) =>
  http.request("post", `${BASE}/addExtraInterest`, {
    data: formData,
    headers: { "Content-Type": "multipart/form-data" }
  });

export const previewEarlyWithdraw = (command: EarlyWithdrawCommand) =>
  http.request("post", `${BASE}/previewEarlyWithdraw`, { data: command });

export const earlyWithdraw = (command: EarlyWithdrawCommand) =>
  http.request("post", `${BASE}/earlyWithdraw`, { data: command });

export const getDepositReminders = (bookId: number) =>
  http.request("get", `${BASE}/reminders`, { params: { bookId } });

export const voidDeposit = (command: { bookId: number; depositId: number }) =>
  http.request("post", `${BASE}/void`, { data: command });

/** 人读导出：Excel 中文 12 列 */
export const exportDepositHuman = (bookId: number) =>
  http.download(`${BASE}/exportHuman`, "存单.xlsx", { params: { bookId } });

/** 机读导出：JSON（字段名固定英文） */
export const exportDepositMachine = (bookId: number) =>
  http.download(`${BASE}/exportMachine`, "deposits.json", {
    params: { bookId }
  });
