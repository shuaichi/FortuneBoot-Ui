<template>
  <el-drawer
    v-model="visible"
    :title="detail ? `存单详情 · ${detail.depositName}` : '存单详情'"
    size="920px"
    destroy-on-close
    append-to-body
  >
    <div v-loading="loading" class="space-y-5">
      <template v-if="detail">
        <!-- 顶部状态与快捷操作栏 -->
        <div
          class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--el-border-color-lighter)]"
        >
          <div class="flex items-center gap-2">
            <el-tag :type="statusTagType(detail.status)">
              {{ detail.statusDesc }}
            </el-tag>
            <el-tag type="info" effect="plain">
              {{ detail.fundingModeDesc }}
            </el-tag>
            <el-tag type="warning" effect="plain">
              {{ detail.dayCountTypeDesc }}
            </el-tag>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <el-button
              type="primary"
              plain
              size="small"
              @click="emit('share-single', detail.depositId)"
            >
              生成电子存单
            </el-button>
            <el-button
              v-if="canActor && detail.status === 2"
              type="success"
              size="small"
              @click="handleRolloverFromDetail"
            >
              到期一键续存
            </el-button>
            <el-button
              v-if="canActor"
              size="small"
              @click="emit('edit', detail)"
            >
              编辑存单
            </el-button>
            <el-button
              v-if="canActor && detail.status === 1"
              type="warning"
              plain
              size="small"
              @click="emit('early-withdraw', detail)"
            >
              提前支取
            </el-button>
          </div>
        </div>

        <!-- 4 核心指标卡 -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            class="rounded-xl border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-lighter)] p-3.5"
          >
            <div class="text-xs text-[var(--el-text-color-secondary)]">
              存入本金 ({{ detail.currencyCode }})
            </div>
            <div
              class="text-lg font-bold font-mono mt-1 text-[var(--el-color-primary)]"
            >
              {{ formatMoneyByCurrency(detail.principal, detail.currencyCode) }}
            </div>
            <div
              v-if="cnyUpperPrincipal"
              class="text-[11px] text-[var(--el-text-color-secondary)] font-serif mt-0.5 truncate"
              :title="cnyUpperPrincipal"
            >
              {{ cnyUpperPrincipal }}
            </div>
          </div>

          <div
            class="rounded-xl border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-lighter)] p-3.5"
          >
            <div class="text-xs text-[var(--el-text-color-secondary)]">
              执行年利率
            </div>
            <div class="text-lg font-bold font-mono mt-1">
              {{ formatAnnualRate(detail.annualRate) }}
            </div>
            <div
              class="text-[11px] text-[var(--el-text-color-secondary)] mt-0.5"
            >
              存期 {{ detail.termMonths }} 个月
            </div>
          </div>

          <div
            class="rounded-xl border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-lighter)] p-3.5"
          >
            <div class="text-xs text-[var(--el-text-color-secondary)]">
              已落袋 / 预计总利息
            </div>
            <div
              class="text-base font-bold font-mono mt-1"
              style="color: var(--fortune-income-color)"
            >
              {{
                formatMoneyByCurrency(
                  detail.receivedInterest,
                  detail.currencyCode
                )
              }}
            </div>
            <div
              class="text-[11px] text-[var(--el-text-color-secondary)] mt-0.5"
            >
              计划总计
              {{
                formatMoneyByCurrency(detail.totalInterest, detail.currencyCode)
              }}
            </div>
          </div>

          <div
            class="rounded-xl border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-lighter)] p-3.5"
          >
            <div class="text-xs text-[var(--el-text-color-secondary)]">
              持有天数 / 到期进度
            </div>
            <div class="text-base font-bold font-mono mt-1">
              {{ detail.heldDays }} 天
              <span
                v-if="detail.status === 1"
                class="text-xs font-normal text-[var(--el-text-color-secondary)]"
              >
                (剩 {{ detail.remainingDays }} 天)
              </span>
            </div>
            <div
              class="text-[11px] text-[var(--el-text-color-secondary)] mt-0.5"
            >
              {{ detail.startDate }} ~ {{ detail.maturityDate }}
            </div>
          </div>
        </div>

        <!-- 提前支取结算摘要（仅提前支取终态展示） -->
        <el-alert
          v-if="detail.status === 3"
          type="warning"
          show-icon
          :closable="false"
          :title="`已于 ${detail.earlyWithdrawDate || '-'} 按活期利率 ${formatAnnualRate(detail.earlyWithdrawRate)} 提前支取：活期实得利息 ${formatMoneyByCurrency(detail.earlyInterest ?? 0, detail.currencyCode)}，倒扣冲回已发定期利息 ${formatMoneyByCurrency(detail.recoveredInterest ?? 0, detail.currencyCode)}。`"
        />

        <!-- 基础信息描述表 -->
        <el-descriptions :column="3" border size="small">
          <el-descriptions-item label="关联储蓄账户">
            {{ detail.bankAccountName || "-" }}
          </el-descriptions-item>
          <el-descriptions-item label="发卡银行/机构">
            {{ detail.payeeName || "未指定" }}
          </el-descriptions-item>
          <el-descriptions-item label="利息收入分类">
            {{ detail.interestCategoryName || "理财收益（自动匹配）" }}
          </el-descriptions-item>
          <el-descriptions-item label="付息方式">
            {{ detail.interestTypeDesc }}
            <span v-if="detail.payFrequencyDesc">
              ({{ detail.payFrequencyDesc }})
            </span>
          </el-descriptions-item>
          <el-descriptions-item label="到期应还本金">
            {{
              formatMoneyByCurrency(
                detail.maturityPrincipal ?? detail.principal,
                detail.currencyCode
              )
            }}
          </el-descriptions-item>
          <el-descriptions-item label="备注">
            {{ detail.remark || "-" }}
          </el-descriptions-item>
        </el-descriptions>

        <!-- 分期付息与还本计划表 -->
        <div>
          <div class="flex items-center justify-between mb-2">
            <div class="text-sm font-semibold">
              分期付息与到期还本计划（共 {{ detail.installments?.length || 0 }}
              期）
            </div>
            <span class="text-xs text-[var(--el-text-color-secondary)]">
              付息日前 7 天内开放确认入账；已确认流水可点击查看/微调实付尾差
            </span>
          </div>

          <el-table :data="detail.installments" border size="small">
            <el-table-column label="期次" width="70" align="center">
              <template #default="{ row }">第 {{ row.seq }} 期</template>
            </el-table-column>
            <el-table-column label="计息区间" min-width="185" align="center">
              <template #default="{ row }">
                <span class="font-mono text-xs"
                  >{{ row.periodStart }} ~ {{ row.dueDate }}</span
                >
              </template>
            </el-table-column>
            <el-table-column
              label="天数"
              prop="days"
              width="66"
              align="center"
            />
            <el-table-column
              label="计划利息 / 实收"
              min-width="145"
              align="right"
            >
              <template #default="{ row }">
                <div class="font-mono">
                  <span>
                    {{
                      formatMoneyByCurrency(
                        row.actualAmount ?? row.interestAmount,
                        detail.currencyCode
                      )
                    }}
                  </span>
                  <div
                    v-if="
                      row.actualAmount != null &&
                      Number(row.actualAmount) !== Number(row.interestAmount)
                    "
                    class="text-[11px] text-[var(--el-text-color-secondary)]"
                  >
                    原计划
                    {{
                      formatMoneyByCurrency(
                        row.interestAmount,
                        detail.currencyCode
                      )
                    }}
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="到期还本" min-width="125" align="right">
              <template #default="{ row }">
                <span v-if="Number(row.principalAmount) > 0" class="font-mono">
                  {{
                    formatMoneyByCurrency(
                      row.principalAmount,
                      detail.currencyCode
                    )
                  }}
                </span>
                <span v-else class="text-[var(--el-text-color-placeholder)]"
                  >-</span
                >
              </template>
            </el-table-column>
            <el-table-column label="状态" width="108" align="center">
              <template #default="{ row }">
                <el-tag
                  size="small"
                  :type="installmentTagType(row.status)"
                  effect="plain"
                >
                  {{ row.statusDesc }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="确认时间" width="150" align="center">
              <template #default="{ row }">
                <span class="font-mono text-xs">{{
                  row.tradeTime || row.confirmDate || "-"
                }}</span>
              </template>
            </el-table-column>
            <el-table-column
              v-if="canActor"
              label="操作"
              width="165"
              fixed="right"
              align="center"
            >
              <template #default="{ row }">
                <template v-if="row.status === 1 && detail.status === 1">
                  <el-button
                    v-if="row.canConfirmNow"
                    link
                    type="primary"
                    size="small"
                    @click="openConfirmDialog(row)"
                  >
                    确认入账
                  </el-button>
                  <el-tooltip
                    v-else
                    content="未进入付息日前 7 天确认窗口，暂不可提前入账"
                    placement="top"
                  >
                    <span>
                      <el-button link type="info" size="small" disabled>
                        未到窗口
                      </el-button>
                    </span>
                  </el-tooltip>
                </template>

                <template v-else-if="row.status === 2">
                  <el-button
                    v-if="row.bill"
                    link
                    type="primary"
                    size="small"
                    @click="openBillEditor(row.bill)"
                  >
                    编辑流水
                  </el-button>
                  <el-popconfirm
                    v-if="detail.status !== 3"
                    :title="
                      Number(row.principalAmount) > 0
                        ? '撤销末期确认将同步删除到期还本与末期利息两笔流水，并将存单回退为「存续中」。确定撤销吗？'
                        : '确定撤销该期派息确认并删除对应利息流水吗？'
                    "
                    @confirm="handleRevokeInstallment(row)"
                  >
                    <template #reference>
                      <el-button link type="danger" size="small">
                        撤销确认
                      </el-button>
                    </template>
                  </el-popconfirm>
                </template>

                <span
                  v-else
                  class="text-xs text-[var(--el-text-color-placeholder)]"
                >
                  {{ row.status === 4 ? "记账前已结" : "-" }}
                </span>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <!-- 额外利息 / 加息券贴息 -->
        <div>
          <div class="flex items-center justify-between mb-2">
            <div>
              <span class="text-sm font-semibold">额外利息 / 加息券贴息</span>
              <span class="text-xs text-[var(--el-text-color-secondary)] ml-2">
                （登记银行加息券、积分返现或手工贴息，支持上传凭证附件）
              </span>
            </div>
            <el-button
              v-if="canActor && detail.status !== 3"
              type="primary"
              plain
              size="small"
              @click="openExtraDialog"
            >
              + 登记额外贴息
            </el-button>
          </div>

          <el-table
            v-if="detail.extras?.length"
            :data="detail.extras"
            border
            size="small"
          >
            <el-table-column
              label="到账时间"
              prop="receivedDate"
              width="165"
              align="center"
            />
            <el-table-column label="入账账户" prop="accountName" width="150" />
            <el-table-column label="贴息金额" width="140" align="right">
              <template #default="{ row }">
                <span
                  class="font-mono font-semibold"
                  style="color: var(--fortune-income-color)"
                >
                  {{ formatMoneyByCurrency(row.amount, detail.currencyCode) }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="附件" width="140">
              <template #default="{ row }">
                <span v-if="row.fileNames?.length" class="text-xs">
                  {{ row.fileNames.join("、") }}
                </span>
                <span
                  v-else
                  class="text-xs text-[var(--el-text-color-placeholder)]"
                  >无</span
                >
              </template>
            </el-table-column>
            <el-table-column label="备注" prop="remark" min-width="150" />
            <el-table-column
              v-if="canActor && detail.status !== 3"
              label="操作"
              width="150"
              align="center"
            >
              <template #default="{ row }">
                <el-button
                  v-if="row.bill"
                  link
                  type="primary"
                  size="small"
                  @click="openBillEditor(row.bill)"
                >
                  编辑流水
                </el-button>
                <el-popconfirm
                  title="确认删除该笔额外贴息并冲回入账流水吗？"
                  @confirm="handleRemoveExtra(row.extraId)"
                >
                  <template #reference>
                    <el-button link type="danger" size="small">删除</el-button>
                  </template>
                </el-popconfirm>
              </template>
            </el-table-column>
          </el-table>
          <div
            v-else
            class="rounded-lg border border-dashed border-[var(--el-border-color)] py-4 text-center text-xs text-[var(--el-text-color-secondary)]"
          >
            暂无额外贴息记录
          </div>
        </div>
      </template>
    </div>

    <!-- 登记额外贴息弹窗 -->
    <el-dialog
      v-model="extraVisible"
      title="登记存单额外利息 / 加息贴息"
      width="500px"
      destroy-on-close
      append-to-body
    >
      <el-form
        ref="extraFormRef"
        :model="extraForm"
        label-width="105px"
        :rules="extraRules"
      >
        <el-form-item label="入账活期账户" prop="accountId">
          <el-select
            v-model="extraForm.accountId"
            filterable
            style="width: 100%"
          >
            <el-option
              v-for="acc in sameCurrencyCheckingAccounts"
              :key="acc.accountId"
              :label="`${acc.accountName} (${acc.currencyCode || 'CNY'})`"
              :value="acc.accountId"
            />
          </el-select>
        </el-form-item>
        <el-form-item
          :label="`贴息金额 (${detail?.currencyCode || 'CNY'})`"
          prop="amount"
        >
          <el-input-number
            v-model="extraForm.amount"
            :min="0.01"
            :precision="2"
            :controls="false"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="到账时间" prop="receivedDate">
          <el-date-picker
            v-model="extraForm.receivedDate"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="备注" prop="remark">
          <el-input
            v-model="extraForm.remark"
            maxlength="200"
            placeholder="如：手机银行 0.5% 加息券返现"
          />
        </el-form-item>
        <el-form-item label="票据附件">
          <el-upload
            multiple
            :auto-upload="false"
            :file-list="extraUploadFiles"
            :on-change="handleExtraFileChange"
            :on-remove="handleExtraFileRemove"
          >
            <el-button size="small">选择图片/凭证文件</el-button>
          </el-upload>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="extraVisible = false">取消</el-button>
        <el-button
          type="primary"
          :loading="extraSubmitting"
          @click="handleSubmitExtra"
        >
          确认登记并入账
        </el-button>
      </template>
    </el-dialog>

    <!-- 分期确认弹窗 -->
    <deposit-confirm-dialog
      v-model="confirmVisible"
      :deposit="confirmDepositCtx"
      :installment="confirmInstallmentCtx"
      @success="handleMutated"
      @rollover="payload => emit('rollover', payload)"
    />

    <!-- 复用账单编辑弹窗用于微调已确认利息流水 -->
    <bill-form
      v-if="billModalVisible"
      v-model="billModalVisible"
      type="edit"
      :group-id="groupId"
      :book-id="bookId"
      :row="editingBillRow"
      @success="handleMutated"
    />
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules, UploadFile } from "element-plus";
import dayjs from "dayjs";
import {
  addDepositExtraInterestApi,
  getDepositDetail,
  removeDepositExtraInterestApi,
  removeDepositInstallmentConfirmApi,
  type FortuneDepositDetailVo,
  type FortuneDepositInstallmentVo,
  type FortuneDepositListVo
} from "@/api/fortune/deposit";
import type { AccountVo } from "@/api/fortune/account";
import type { BillVo } from "@/api/fortune/bill";
import { formatMoneyByCurrency } from "@/utils/currency";
import {
  formatAnnualRate,
  toChineseFinancialUppercase
} from "@/utils/chineseCurrency";
import { message } from "@/utils/message";
import BillForm from "@/views/fortune/bill/bill-form.vue";
import DepositConfirmDialog, {
  type ConfirmDepositContext,
  type ConfirmInstallmentContext,
  type RolloverPresetPayload
} from "./deposit-confirm-dialog.vue";

const props = defineProps<{
  modelValue: boolean;
  groupId: number;
  bookId: number;
  depositId: number | null;
  accounts: AccountVo[];
  canActor: boolean;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "refresh"): void;
  (e: "edit", row: FortuneDepositListVo): void;
  (e: "early-withdraw", row: FortuneDepositListVo): void;
  (e: "share-single", depositId: number): void;
  (e: "rollover", payload: RolloverPresetPayload): void;
}>();

const visible = computed({
  get: () => props.modelValue,
  set: v => emit("update:modelValue", v)
});

const loading = ref(false);
const detail = ref<FortuneDepositDetailVo | null>(null);

const confirmVisible = ref(false);
const confirmInstallmentCtx = ref<ConfirmInstallmentContext | null>(null);

const billModalVisible = ref(false);
const editingBillRow = ref<BillVo>();

const extraVisible = ref(false);
const extraSubmitting = ref(false);
const extraFormRef = ref<FormInstance>();
const extraUploadFiles = ref<UploadFile[]>([]);
const extraForm = reactive({
  accountId: undefined as number | undefined,
  amount: 10 as number | undefined,
  receivedDate: "",
  remark: ""
});

const extraRules: FormRules = {
  accountId: [{ required: true, message: "请选择入账账户", trigger: "change" }],
  amount: [{ required: true, message: "请输入贴息金额", trigger: "blur" }],
  receivedDate: [
    { required: true, message: "请选择到账时间", trigger: "change" }
  ]
};

const cnyUpperPrincipal = computed(() =>
  detail.value
    ? toChineseFinancialUppercase(
        detail.value.principal,
        detail.value.currencyCode
      )
    : ""
);

const sameCurrencyCheckingAccounts = computed(() => {
  const targetCurrency = (detail.value?.currencyCode || "CNY").toUpperCase();
  return (props.accounts ?? []).filter(
    acc =>
      Number(acc.accountType) === 1 &&
      acc.enable !== false &&
      (acc.currencyCode || "CNY").toUpperCase() === targetCurrency
  );
});

const confirmDepositCtx = computed<ConfirmDepositContext | null>(() => {
  if (!detail.value) return null;
  return {
    bookId: detail.value.bookId,
    depositId: detail.value.depositId,
    depositName: detail.value.depositName,
    currencyCode: detail.value.currencyCode,
    bankAccountId: detail.value.bankAccountId,
    bankAccountName: detail.value.bankAccountName,
    payeeId: detail.value.payeeId,
    interestCategoryId: detail.value.interestCategoryId,
    dayCountType: detail.value.dayCountType,
    termMonths: detail.value.termMonths,
    interestType: detail.value.interestType,
    payFrequency: detail.value.payFrequency,
    annualRate: detail.value.annualRate
  };
});

function statusTagType(status: number) {
  if (status === 2) return "success";
  if (status === 3) return "warning";
  return "primary";
}

function installmentTagType(status: number) {
  if (status === 2) return "success";
  if (status === 3) return "warning";
  if (status === 4) return "info";
  return "primary";
}

async function fetchDetail() {
  if (!props.bookId || !props.depositId) return;
  loading.value = true;
  try {
    const res = await getDepositDetail(props.bookId, props.depositId);
    detail.value = res.data;
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "加载存单详情失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.modelValue, props.depositId],
  ([open, id]) => {
    if (open && id) {
      fetchDetail();
    }
  },
  { immediate: true }
);

function openConfirmDialog(row: FortuneDepositInstallmentVo) {
  confirmInstallmentCtx.value = {
    installmentId: row.installmentId,
    seq: row.seq,
    dueDate: row.dueDate,
    interestAmount: row.interestAmount,
    principalAmount: row.principalAmount
  };
  confirmVisible.value = true;
}

function openBillEditor(bill: BillVo) {
  editingBillRow.value = bill;
  billModalVisible.value = true;
}

async function handleRevokeInstallment(row: FortuneDepositInstallmentVo) {
  if (!detail.value) return;
  loading.value = true;
  try {
    await removeDepositInstallmentConfirmApi({
      bookId: detail.value.bookId,
      depositId: detail.value.depositId,
      installmentId: row.installmentId
    });
    message("已撤销该期确认并回滚对应派生流水", { type: "success" });
    await handleMutated();
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "撤销失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

function openExtraDialog() {
  if (!detail.value) return;
  extraForm.accountId =
    detail.value.bankAccountId ||
    sameCurrencyCheckingAccounts.value[0]?.accountId;
  extraForm.amount = 10;
  extraForm.receivedDate = dayjs().format("YYYY-MM-DD HH:mm:ss");
  extraForm.remark = "";
  extraUploadFiles.value = [];
  extraVisible.value = true;
}

function handleExtraFileChange(_file: UploadFile, fileList: UploadFile[]) {
  extraUploadFiles.value = fileList;
}

function handleExtraFileRemove(_file: UploadFile, fileList: UploadFile[]) {
  extraUploadFiles.value = fileList;
}

async function handleSubmitExtra() {
  if (!detail.value || extraSubmitting.value) return;
  await extraFormRef.value?.validate();
  if (!extraForm.accountId || !extraForm.amount) return;

  extraSubmitting.value = true;
  try {
    const rawFiles = extraUploadFiles.value
      .map(f => f.raw as File | undefined)
      .filter((f): f is File => Boolean(f));
    await addDepositExtraInterestApi(
      {
        bookId: detail.value.bookId,
        depositId: detail.value.depositId,
        accountId: Number(extraForm.accountId),
        amount: Number(extraForm.amount),
        receivedDate: extraForm.receivedDate,
        remark: extraForm.remark?.trim() || undefined
      },
      rawFiles
    );
    message("额外贴息已入账", { type: "success" });
    extraVisible.value = false;
    await handleMutated();
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "登记额外贴息失败", { type: "error" });
    }
  } finally {
    extraSubmitting.value = false;
  }
}

async function handleRemoveExtra(extraId: number) {
  if (!detail.value) return;
  loading.value = true;
  try {
    await removeDepositExtraInterestApi({
      bookId: detail.value.bookId,
      depositId: detail.value.depositId,
      extraId
    });
    message("已删除额外贴息记录并冲回入账流水", { type: "success" });
    await handleMutated();
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "删除额外贴息失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

function handleRolloverFromDetail() {
  if (!detail.value) return;
  emit("rollover", {
    depositName: `${detail.value.depositName}-续存`,
    bankAccountId: detail.value.bankAccountId,
    payeeId: detail.value.payeeId ?? null,
    interestCategoryId: detail.value.interestCategoryId ?? null,
    dayCountType: detail.value.dayCountType,
    termMonths: detail.value.termMonths,
    interestType: detail.value.interestType,
    payFrequency: detail.value.payFrequency ?? null,
    annualRate: detail.value.annualRate,
    principal: Number(detail.value.principal),
    startDate: dayjs().format("YYYY-MM-DD")
  });
}

async function handleMutated() {
  await fetchDetail();
  emit("refresh");
}

defineExpose({
  fetchDetail
});
</script>
