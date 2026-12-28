import { http } from "@/utils/http";
import type { BillVo } from "@/api/fortune/bill";

export interface DepositCurrencyBreakdownVo {
  currencyCode: string;
  activeCount: number;
  activePrincipal: number;
  expectedInterest: number;
  weightedAvgRate: number;
}

export interface FortuneDepositOverviewVo {
  bookId: number;
  bookCurrency: string;
  activeCount: number;
  maturedCount: number;
  earlyWithdrawnCount: number;
  activePrincipalConverted: number;
  expectedActiveInterestConverted: number;
  receivedInterestConverted: number;
  weightedAvgAnnualRate: number;
  upcoming30dMaturityCount: number;
  upcoming30dMaturityAmountConverted: number;
  fxConversionIncomplete?: boolean;
  currencyBreakdown?: DepositCurrencyBreakdownVo[];
}

export interface FortuneDepositReminderVo {
  depositId: number;
  installmentId: number;
  depositName: string;
  currencyCode: string;
  payeeName?: string;
  bankAccountName?: string;
  seq: number;
  dueDate: string;
  earlyDays?: number;
  overdueDays?: number;
  interestAmount: number;
  principalAmount: number;
  /** 1=分期利息, 2=到期还本及末期利息, 3=到期一次性还本付息 */
  reminderType: number;
  reminderTypeDesc?: string;
  reminderText?: string;
}

export interface FortuneDepositListVo {
  depositId: number;
  bookId: number;
  depositName: string;
  status: number;
  statusDesc: string;
  fundingMode: number;
  fundingModeDesc: string;
  dayCountType: number;
  dayCountTypeDesc: string;
  currencyCode: string;
  principal: number;
  annualRate: number;
  startDate: string;
  maturityDate: string;
  termMonths: number;
  interestType: number;
  interestTypeDesc: string;
  payFrequency?: number | null;
  payFrequencyDesc?: string | null;
  payDay?: number | null;
  bankAccountId: number;
  bankAccountName?: string;
  payeeId?: number | null;
  payeeName?: string | null;
  interestCategoryId?: number | null;
  interestCategoryName?: string | null;
  depositAccountId: number;
  installmentCount: number;
  totalInterest: number;
  receivedInterest: number;
  remainingInstallmentCount: number;
  nextDueDate?: string | null;
  nextInterestAmount?: number | null;
  cleanEditable: boolean;
  remark?: string | null;
}

export interface FortuneDepositInstallmentVo {
  installmentId: number;
  seq: number;
  periodStart: string;
  dueDate: string;
  days: number;
  interestAmount: number;
  actualAmount?: number | null;
  principalAmount: number;
  /** 1=待确认, 2=已确认, 3=已提前支取作废, 4=既往已结 */
  status: number;
  statusDesc: string;
  confirmDate?: string | null;
  interestBillId?: number | null;
  principalBillId?: number | null;
  accountName?: string | null;
  tradeTime?: string | null;
  remark?: string | null;
  fileNames?: string[];
  canConfirmNow?: boolean;
  bill?: BillVo | null;
}

export interface FortuneDepositExtraVo {
  extraId: number;
  amount: number;
  billId: number;
  receivedDate: string;
  accountId: number;
  accountName?: string;
  remark?: string | null;
  fileNames?: string[];
  bill?: BillVo | null;
}

export interface FortuneDepositDetailVo extends FortuneDepositListVo {
  maturityPrincipal: number;
  heldDays: number;
  remainingDays: number;
  earlyWithdrawDate?: string | null;
  earlyWithdrawRate?: number | null;
  earlyInterest?: number | null;
  recoveredInterest?: number | null;
  installments: FortuneDepositInstallmentVo[];
  extras: FortuneDepositExtraVo[];
}

export interface DepositScheduleInstallmentVo {
  seq: number;
  periodStart: string;
  dueDate: string;
  days: number;
  interestAmount: number;
  principalAmount: number;
  status: number;
  statusDesc?: string;
}

export interface DepositSchedulePreviewVo {
  maturityDate: string;
  currencyCode: string;
  dayCountType: number;
  dayCountTypeDesc: string;
  totalInterest: number;
  installmentCount: number;
  installments: DepositScheduleInstallmentVo[];
}

export interface FortuneDepositConfirmVo {
  depositId: number;
  installmentId: number;
  depositStatus: number;
  interestBillId?: number | null;
  principalBillId?: number | null;
  matured: boolean;
  rolloverPrincipal: number;
  rolloverPrincipalAndInterest: number;
}

export interface FortuneDepositEarlyWithdrawPreviewVo {
  heldDays: number;
  demandYearDays: number;
  currencyCode: string;
  plannedTotalInterest: number;
  demandInterest: number;
  lossInterest: number;
  paidInterest: number;
  recoverAmount: number;
  settlementInterestDelta: number;
  actualReceipt: number;
}

export interface FortuneDepositEarlyWithdrawVo {
  depositId: number;
  status: number;
  principalBillId: number;
  interestBillId?: number | null;
  earlyInterest: number;
  recoveredInterest: number;
  settlementInterestDelta: number;
  actualReceipt: number;
}

export interface ShareSnapshotCurrencyBreakdown {
  currencyCode: string;
  count: number;
  totalPrincipal: number;
  totalExpectedInterest: number;
  totalReceivedInterest: number;
  convertedPrincipal: number;
  sharePercent: number;
  weightedAvgRate: number;
}

export interface ShareSnapshotBankBreakdown {
  institutionName: string;
  count: number;
  convertedPrincipal: number;
  sharePercent: number;
}

export interface ShareSnapshotTimelineItem {
  yearMonth: string;
  count: number;
  convertedPrincipal: number;
  convertedInterest: number;
}

export interface ShareSnapshotInstallmentItem {
  seq: number;
  periodStart: string;
  dueDate: string;
  days: number;
  interestAmount: number;
  principalAmount: number;
  status: number;
  statusDesc: string;
}

export interface ShareSnapshotDepositItem {
  depositId: number;
  certificateNo: string;
  depositName: string;
  status: number;
  statusDesc: string;
  currencyCode: string;
  principal: number;
  convertedPrincipal: number;
  sharePercent: number;
  annualRate: number;
  dayCountType: number;
  dayCountTypeDesc: string;
  fundingMode: number;
  fundingModeDesc: string;
  interestType: number;
  interestTypeDesc: string;
  payFrequencyDesc?: string | null;
  termMonths: number;
  startDate: string;
  maturityDate: string;
  heldDays: number;
  remainingDays: number;
  progressPercent: number;
  totalInterest: number;
  receivedInterest: number;
  maturityTotalAmount: number;
  institutionName: string;
  bankAccountName: string;
  bankCardTail4?: string | null;
  bankCardNoFull?: string | null;
  interestCategoryName?: string | null;
  installmentCount: number;
  confirmedInstallmentCount: number;
  nextDueDate?: string | null;
  remark?: string | null;
  installments: ShareSnapshotInstallmentItem[];
}

export interface FortuneDepositShareSnapshotVo {
  bookId: number;
  bookName: string;
  bookCurrency: string;
  groupName: string;
  generatedAt: string;
  totalCount: number;
  activeCount: number;
  totalPrincipalConverted: number;
  totalExpectedInterestConverted: number;
  totalReceivedInterestConverted: number;
  totalMaturityAmountConverted: number;
  weightedAvgAnnualRate: number;
  earliestMaturityDate?: string | null;
  nextMaturityDepositName?: string | null;
  nextMaturityDays?: number | null;
  fxConversionIncomplete?: boolean;
  currencyBreakdown: ShareSnapshotCurrencyBreakdown[];
  bankBreakdown: ShareSnapshotBankBreakdown[];
  maturityTimeline: ShareSnapshotTimelineItem[];
  items: ShareSnapshotDepositItem[];
}

export interface FortuneDepositQuery extends BasePageQuery {
  bookId?: number;
  status?: number | null;
  depositName?: string | null;
  payeeId?: number | null;
  bankAccountId?: number | null;
  currencyCode?: string | null;
  depositIds?: number[];
}

export interface DepositPreviewScheduleCommand {
  bookId: number;
  bankAccountId?: number | null;
  principal: number;
  annualRate: number;
  startDate: string;
  termMonths: number;
  interestType: number;
  payFrequency?: number | null;
  payDay?: number | null;
  dayCountType?: number | null;
  fundingMode?: number | null;
  markHistoricalInstallmentsSettled?: boolean;
}

export interface FortuneDepositAddCommand {
  bookId: number;
  depositName?: string;
  requestId?: string;
  bankAccountId: number;
  payeeId?: number | null;
  interestCategoryId?: number | null;
  fundingMode?: number;
  markHistoricalInstallmentsSettled?: boolean;
  dayCountType?: number;
  principal: number;
  annualRate: number;
  startDate: string;
  termMonths: number;
  interestType: number;
  payFrequency?: number | null;
  payDay?: number | null;
  remark?: string;
}

export interface FortuneDepositModifyCommand {
  bookId: number;
  depositId: number;
  depositName?: string;
  bankAccountId?: number | null;
  payeeId?: number | null;
  interestCategoryId?: number | null;
  fundingMode?: number | null;
  markHistoricalInstallmentsSettled?: boolean;
  dayCountType?: number | null;
  principal?: number | null;
  annualRate?: number | null;
  startDate?: string | null;
  termMonths?: number | null;
  interestType?: number | null;
  payFrequency?: number | null;
  payDay?: number | null;
  remark?: string | null;
}

export interface FortuneDepositConfirmCommand {
  bookId: number;
  depositId: number;
  installmentId: number;
  confirmDate?: string;
  remark?: string;
}

export interface FortuneDepositRemoveInstallmentCommand {
  bookId: number;
  depositId: number;
  installmentId: number;
}

export interface FortuneDepositExtraCommand {
  bookId: number;
  depositId: number;
  amount: number;
  receivedDate: string;
  accountId: number;
  remark?: string;
}

export interface FortuneDepositRemoveExtraCommand {
  bookId: number;
  depositId: number;
  extraId: number;
}

export interface FortuneDepositEarlyWithdrawCommand {
  bookId: number;
  depositId: number;
  withdrawDate: string;
  demandAnnualRate: number;
  recoverPaidInterest?: boolean;
  remark?: string;
}

export interface FortuneDepositVoidCommand {
  bookId: number;
  depositId: number;
}

export interface FortuneDepositShareSnapshotParams {
  bookId: number;
  depositIds?: number[];
  status?: number | null;
}

export function getDepositOverview(bookId: number) {
  return http.request<ResponseData<FortuneDepositOverviewVo>>(
    "get",
    "/fortune/deposit/overview",
    { params: { bookId } }
  );
}

export function getDepositReminders(bookId: number) {
  return http.request<ResponseData<FortuneDepositReminderVo[]>>(
    "get",
    "/fortune/deposit/reminders",
    { params: { bookId } }
  );
}

export function getDepositPage(params: FortuneDepositQuery) {
  const normalizedParams: Record<string, unknown> = { ...params };
  if (Array.isArray(params.depositIds) && params.depositIds.length > 0) {
    normalizedParams.depositIds = params.depositIds.join(",");
  } else {
    delete normalizedParams.depositIds;
  }
  return http.request<ResponseData<PageDTO<FortuneDepositListVo>>>(
    "get",
    "/fortune/deposit/getPage",
    { params: normalizedParams }
  );
}

export function getDepositDetail(bookId: number, depositId: number) {
  return http.request<ResponseData<FortuneDepositDetailVo>>(
    "get",
    `/fortune/deposit/${bookId}/${depositId}`
  );
}

export function getDepositShareSnapshot(
  params: FortuneDepositShareSnapshotParams
) {
  const queryParams: Record<string, unknown> = { bookId: params.bookId };
  if (Array.isArray(params.depositIds) && params.depositIds.length > 0) {
    queryParams.depositIds = params.depositIds.join(",");
  }
  if (params.status != null) {
    queryParams.status = params.status;
  }
  return http.request<ResponseData<FortuneDepositShareSnapshotVo>>(
    "get",
    "/fortune/deposit/shareSnapshot",
    { params: queryParams }
  );
}

export function previewDepositSchedule(data: DepositPreviewScheduleCommand) {
  return http.request<ResponseData<DepositSchedulePreviewVo>>(
    "post",
    "/fortune/deposit/previewSchedule",
    { data }
  );
}

export function addDepositApi(data: FortuneDepositAddCommand) {
  return http.request<ResponseData<FortuneDepositDetailVo>>(
    "post",
    "/fortune/deposit/add",
    { data }
  );
}

export function modifyDepositApi(data: FortuneDepositModifyCommand) {
  return http.request<ResponseData<FortuneDepositDetailVo>>(
    "post",
    "/fortune/deposit/modify",
    { data }
  );
}

export function confirmDepositInstallmentApi(
  data: FortuneDepositConfirmCommand
) {
  return http.request<ResponseData<FortuneDepositConfirmVo>>(
    "post",
    "/fortune/deposit/confirmInstallment",
    { data }
  );
}

export function removeDepositInstallmentConfirmApi(
  data: FortuneDepositRemoveInstallmentCommand
) {
  return http.request<ResponseData<FortuneDepositDetailVo>>(
    "post",
    "/fortune/deposit/removeInstallmentConfirm",
    { data }
  );
}

export function addDepositExtraInterestApi(
  command: FortuneDepositExtraCommand,
  files: File[] = []
) {
  const formData = new FormData();
  formData.append(
    "data",
    new Blob([JSON.stringify(command)], { type: "application/json" })
  );
  files.forEach(file => {
    formData.append("files", file);
  });
  return http.request<ResponseData<FortuneDepositExtraVo>>(
    "post",
    "/fortune/deposit/addExtraInterest",
    {
      data: formData,
      headers: {
        "Content-Type": "multipart/form-data"
      }
    }
  );
}

export function removeDepositExtraInterestApi(
  data: FortuneDepositRemoveExtraCommand
) {
  return http.request<ResponseData<FortuneDepositDetailVo>>(
    "post",
    "/fortune/deposit/removeExtraInterest",
    { data }
  );
}

export function previewDepositEarlyWithdrawApi(
  data: FortuneDepositEarlyWithdrawCommand
) {
  return http.request<ResponseData<FortuneDepositEarlyWithdrawPreviewVo>>(
    "post",
    "/fortune/deposit/previewEarlyWithdraw",
    { data }
  );
}

export function earlyWithdrawDepositApi(
  data: FortuneDepositEarlyWithdrawCommand
) {
  return http.request<ResponseData<FortuneDepositEarlyWithdrawVo>>(
    "post",
    "/fortune/deposit/earlyWithdraw",
    { data }
  );
}

export function voidDepositApi(data: FortuneDepositVoidCommand) {
  return http.request<ResponseData<void>>("post", "/fortune/deposit/void", {
    data
  });
}

export function exportDepositHumanExcelApi(
  params: FortuneDepositQuery,
  fileName: string
) {
  const queryParams: Record<string, unknown> = { ...params };
  if (Array.isArray(params.depositIds) && params.depositIds.length > 0) {
    queryParams.depositIds = params.depositIds.join(",");
  } else {
    delete queryParams.depositIds;
  }
  return http.download("/fortune/deposit/exportHuman", fileName, {
    params: queryParams
  });
}

export function exportDepositMachineJsonApi(
  params: FortuneDepositQuery,
  fileName: string
) {
  const queryParams: Record<string, unknown> = { ...params };
  if (Array.isArray(params.depositIds) && params.depositIds.length > 0) {
    queryParams.depositIds = params.depositIds.join(",");
  } else {
    delete queryParams.depositIds;
  }
  return http.download("/fortune/deposit/exportMachine", fileName, {
    params: queryParams
  });
}
