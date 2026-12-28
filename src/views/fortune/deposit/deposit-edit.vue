<template>
  <el-dialog
    v-model="visible"
    title="编辑定期存单"
    width="860px"
    top="6vh"
    destroy-on-close
    append-to-body
  >
    <div v-loading="detailLoading">
      <el-alert
        v-if="isCleanEditable"
        type="info"
        show-icon
        :closable="false"
        class="mb-4"
        title="当前存单尚无已确认派息或额外贴息记录（干净状态），支持修改全部财务参数并自动重建建单本金流水与分期计划。"
      />
      <el-alert
        v-else
        type="warning"
        show-icon
        :closable="false"
        class="mb-4"
        title="当前存单已有入账记录或已结清，本金、利率、期限、账户及计息基准已安全锁定；仅可调整存单名称、发卡机构、利息分类与备注。"
      />

      <el-form
        ref="formRef"
        :model="formData"
        label-width="116px"
        :rules="rules"
      >
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="存单名称" prop="depositName">
              <el-input
                v-model="formData.depositName"
                maxlength="50"
                clearable
                placeholder="请输入存单名称"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="入账方式" prop="fundingMode">
              <el-select
                v-model="formData.fundingMode"
                :disabled="!isCleanEditable"
                style="width: 100%"
              >
                <el-option
                  v-for="opt in DEPOSIT_FUNDING_MODE_OPTIONS"
                  :key="opt.value"
                  :label="opt.label"
                  :value="opt.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item
          v-if="isCleanEditable && formData.fundingMode === 2"
          label="历史期次处理"
        >
          <div class="flex items-center gap-3">
            <el-switch v-model="formData.markHistoricalInstallmentsSettled" />
            <span class="text-xs text-[var(--el-text-color-secondary)]">
              重建计划时将起存日至今日前的历史纯利息期次标记为「既往已结」
            </span>
          </div>
        </el-form-item>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="关联储蓄账户" prop="bankAccountId">
              <el-select
                v-model="formData.bankAccountId"
                :disabled="!isCleanEditable"
                filterable
                style="width: 100%"
              >
                <el-option
                  v-for="acc in accountChoices"
                  :key="acc.accountId"
                  :label="`${acc.accountName} (${acc.currencyCode || 'CNY'})`"
                  :value="acc.accountId"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item
              :label="`存入本金 (${selectedCurrency})`"
              prop="principal"
            >
              <el-input-number
                v-model="formData.principal"
                :disabled="!isCleanEditable"
                :min="0.01"
                :precision="2"
                :controls="false"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="执行年利率(%)" prop="annualRate">
              <el-input-number
                v-model="formData.annualRate"
                :disabled="!isCleanEditable"
                :min="0.0001"
                :max="30"
                :precision="4"
                :step="0.05"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="计息日基准" prop="dayCountType">
              <el-select
                v-model="formData.dayCountType"
                :disabled="!isCleanEditable"
                style="width: 100%"
              >
                <el-option
                  v-for="opt in DEPOSIT_DAY_COUNT_OPTIONS"
                  :key="opt.value"
                  :label="opt.label"
                  :value="opt.value"
                  class="fortune-multiline-option"
                >
                  <div class="flex flex-col gap-0.5">
                    <span class="text-sm leading-snug">{{ opt.label }}</span>
                    <span
                      class="text-xs leading-snug text-[var(--el-text-color-secondary)]"
                    >
                      {{ opt.desc }}
                    </span>
                  </div>
                </el-option>
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="起存日期" prop="startDate">
              <el-date-picker
                v-model="formData.startDate"
                :disabled="!isCleanEditable"
                type="date"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="存期(月)" prop="termMonths">
              <div class="w-full">
                <el-input-number
                  v-model="formData.termMonths"
                  :disabled="!isCleanEditable"
                  :min="1"
                  :max="240"
                  style="width: 100%"
                />
                <div
                  v-if="isCleanEditable"
                  class="mt-2 flex flex-wrap gap-1.5 leading-normal"
                >
                  <el-tag
                    v-for="p in DEPOSIT_TERM_PRESETS"
                    :key="p.months"
                    size="small"
                    class="cursor-pointer"
                    :effect="
                      formData.termMonths === p.months ? 'dark' : 'plain'
                    "
                    @click="formData.termMonths = p.months"
                  >
                    {{ p.label }}
                  </el-tag>
                </div>
              </div>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="付息方式" prop="interestType">
              <el-select
                v-model="formData.interestType"
                :disabled="!isCleanEditable"
                style="width: 100%"
                @change="handleInterestTypeChange"
              >
                <el-option
                  v-for="opt in DEPOSIT_INTEREST_TYPE_OPTIONS"
                  :key="opt.value"
                  :label="opt.label"
                  :value="opt.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col v-if="formData.interestType === 2" :span="12">
            <el-form-item label="付息频率" prop="payFrequency">
              <el-select
                v-model="formData.payFrequency"
                :disabled="!isCleanEditable"
                style="width: 100%"
              >
                <el-option
                  v-for="opt in DEPOSIT_PAY_FREQUENCY_OPTIONS"
                  :key="opt.value"
                  :label="opt.label"
                  :value="opt.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row v-if="formData.interestType === 2" :gutter="20">
          <el-col :span="12">
            <el-form-item label="固定付息日" prop="payDay">
              <el-input-number
                v-model="formData.payDay"
                :disabled="!isCleanEditable"
                :min="1"
                :max="31"
                placeholder="1~31"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="发卡银行/机构" prop="payeeId">
              <el-select
                v-model="formData.payeeId"
                filterable
                clearable
                placeholder="选填：绑定发卡机构"
                style="width: 100%"
              >
                <el-option
                  v-for="p in payeeOptions"
                  :key="p.payeeId"
                  :label="p.payeeName"
                  :value="p.payeeId"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="利息收入分类" prop="interestCategoryId">
              <el-tree-select
                v-model="formData.interestCategoryId"
                :data="incomeCategoryOptions"
                :props="{
                  label: 'categoryName',
                  children: 'children'
                }"
                check-strictly
                filterable
                clearable
                node-key="categoryId"
                placeholder="留空默认自动匹配「理财收益」"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="备注" prop="remark">
          <el-input
            v-model="formData.remark"
            type="textarea"
            :rows="2"
            maxlength="200"
            show-word-limit
            placeholder="选填备注"
          />
        </el-form-item>
      </el-form>

      <div
        v-if="isCleanEditable && previewData"
        v-loading="previewLoading"
        class="mt-2 rounded-xl border border-[var(--el-border-color)] p-3 text-xs flex items-center justify-between"
      >
        <span class="font-semibold">重建后计划摘要：</span>
        <span>
          到期日
          <strong class="font-mono">{{ previewData.maturityDate }}</strong> · 共
          <strong>{{ previewData.installmentCount }}</strong> 期 · 预计总利息
          <strong
            class="font-mono"
            style="color: var(--fortune-income-color)"
            >{{
              formatMoneyByCurrency(previewData.totalInterest, selectedCurrency)
            }}</strong
          >
        </span>
      </div>
    </div>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        保存修改
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import {
  getDepositDetail,
  modifyDepositApi,
  previewDepositSchedule,
  type DepositSchedulePreviewVo,
  type FortuneDepositListVo
} from "@/api/fortune/deposit";
import type { AccountVo } from "@/api/fortune/account";
import type { PayeeVo } from "@/api/fortune/payee";
import type { CategoryVo } from "@/api/fortune/category";
import {
  DEPOSIT_DAY_COUNT_OPTIONS,
  DEPOSIT_FUNDING_MODE_OPTIONS,
  DEPOSIT_INTEREST_TYPE_OPTIONS,
  DEPOSIT_PAY_FREQUENCY_OPTIONS,
  DEPOSIT_TERM_PRESETS
} from "@/utils/depositContract";
import { formatMoneyByCurrency } from "@/utils/currency";
import { message } from "@/utils/message";

const props = defineProps<{
  modelValue: boolean;
  bookId: number;
  row: FortuneDepositListVo | null;
  accounts: AccountVo[];
  payeeOptions: PayeeVo[];
  incomeCategoryOptions: CategoryVo[];
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "success"): void;
}>();

const visible = computed({
  get: () => props.modelValue,
  set: v => emit("update:modelValue", v)
});

const formRef = ref<FormInstance>();
const detailLoading = ref(false);
const previewLoading = ref(false);
const submitting = ref(false);
const isCleanEditable = ref(false);
const previewData = ref<DepositSchedulePreviewVo | null>(null);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const formData = reactive({
  depositName: "",
  fundingMode: 1,
  markHistoricalInstallmentsSettled: true,
  bankAccountId: undefined as number | undefined,
  payeeId: null as number | null,
  interestCategoryId: null as number | null,
  dayCountType: 1,
  principal: 10000,
  annualRate: 2.0,
  startDate: "",
  termMonths: 12,
  interestType: 1,
  payFrequency: null as number | null,
  payDay: undefined as number | undefined,
  remark: ""
});

const accountChoices = computed(() => {
  const list = (props.accounts ?? []).filter(
    acc => Number(acc.accountType) === 1
  );
  if (
    formData.bankAccountId &&
    !list.some(a => Number(a.accountId) === Number(formData.bankAccountId)) &&
    props.row
  ) {
    list.push({
      accountId: formData.bankAccountId,
      accountName: props.row.bankAccountName || `#${formData.bankAccountId}`,
      currencyCode: props.row.currencyCode || "CNY",
      canExpense: true,
      canIncome: true,
      canTransferOut: true,
      canTransferIn: true,
      include: true,
      enable: true
    });
  }
  return list;
});

const selectedCurrency = computed(() => {
  const acc = accountChoices.value.find(
    a => Number(a.accountId) === Number(formData.bankAccountId)
  );
  return acc?.currencyCode || props.row?.currencyCode || "CNY";
});

const rules: FormRules = {
  depositName: [{ required: true, message: "请输入存单名称", trigger: "blur" }]
};

function handleInterestTypeChange(val: number) {
  if (val === 1) {
    formData.payFrequency = null;
    formData.payDay = undefined;
  } else if (!formData.payFrequency) {
    formData.payFrequency = 1;
  }
}

async function loadDetail() {
  if (!props.row || !props.bookId) return;
  detailLoading.value = true;
  try {
    const res = await getDepositDetail(props.bookId, props.row.depositId);
    const d = res.data;
    isCleanEditable.value = Boolean(d.cleanEditable);
    formData.depositName = d.depositName || "";
    formData.fundingMode = d.fundingMode ?? 1;
    formData.markHistoricalInstallmentsSettled = (d.installments ?? []).some(
      i => i.status === 4
    );
    formData.bankAccountId = d.bankAccountId;
    formData.payeeId = d.payeeId ?? null;
    formData.interestCategoryId = d.interestCategoryId ?? null;
    formData.dayCountType = d.dayCountType ?? 1;
    formData.principal = Number(d.principal);
    formData.annualRate = Number(d.annualRate);
    formData.startDate = d.startDate;
    formData.termMonths = Number(d.termMonths);
    formData.interestType = Number(d.interestType);
    formData.payFrequency = d.interestType === 2 ? (d.payFrequency ?? 1) : null;
    formData.payDay = d.payDay ?? undefined;
    formData.remark = d.remark ?? "";
    if (isCleanEditable.value) {
      await fetchPreview();
    }
  } finally {
    detailLoading.value = false;
  }
}

async function fetchPreview() {
  if (
    !isCleanEditable.value ||
    !props.bookId ||
    !formData.principal ||
    !formData.annualRate ||
    !formData.startDate ||
    !formData.termMonths
  ) {
    previewData.value = null;
    return;
  }
  previewLoading.value = true;
  try {
    const res = await previewDepositSchedule({
      bookId: props.bookId,
      bankAccountId: formData.bankAccountId ?? null,
      principal: Number(formData.principal),
      annualRate: Number(formData.annualRate),
      startDate: formData.startDate,
      termMonths: Number(formData.termMonths),
      interestType: Number(formData.interestType),
      payFrequency:
        formData.interestType === 2 ? Number(formData.payFrequency) : null,
      payDay:
        formData.interestType === 2 && formData.payDay
          ? Number(formData.payDay)
          : null,
      dayCountType: Number(formData.dayCountType),
      fundingMode: Number(formData.fundingMode),
      markHistoricalInstallmentsSettled:
        formData.fundingMode === 2
          ? formData.markHistoricalInstallmentsSettled
          : false
    });
    previewData.value = res.data;
  } catch {
    previewData.value = null;
  } finally {
    previewLoading.value = false;
  }
}

watch(
  () => props.modelValue,
  open => {
    if (open) {
      previewData.value = null;
      loadDetail();
    }
  },
  { immediate: true }
);

watch(
  () => [
    formData.bankAccountId,
    formData.fundingMode,
    formData.markHistoricalInstallmentsSettled,
    formData.principal,
    formData.annualRate,
    formData.startDate,
    formData.termMonths,
    formData.dayCountType,
    formData.interestType,
    formData.payFrequency,
    formData.payDay
  ],
  () => {
    if (!props.modelValue || !isCleanEditable.value) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      fetchPreview();
    }, 300);
  }
);

onBeforeUnmount(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
});

async function handleSubmit() {
  if (!props.row || !props.bookId || submitting.value) return;
  await formRef.value?.validate();
  submitting.value = true;
  try {
    const payload = isCleanEditable.value
      ? {
          bookId: props.bookId,
          depositId: props.row.depositId,
          depositName: formData.depositName.trim(),
          fundingMode: Number(formData.fundingMode),
          markHistoricalInstallmentsSettled:
            formData.fundingMode === 2
              ? formData.markHistoricalInstallmentsSettled
              : false,
          bankAccountId: Number(formData.bankAccountId),
          payeeId: formData.payeeId ?? null,
          interestCategoryId: formData.interestCategoryId ?? null,
          dayCountType: Number(formData.dayCountType),
          principal: Number(formData.principal),
          annualRate: Number(formData.annualRate),
          startDate: formData.startDate,
          termMonths: Number(formData.termMonths),
          interestType: Number(formData.interestType),
          payFrequency:
            formData.interestType === 2 ? Number(formData.payFrequency) : null,
          payDay:
            formData.interestType === 2 && formData.payDay
              ? Number(formData.payDay)
              : null,
          remark: formData.remark ?? ""
        }
      : {
          bookId: props.bookId,
          depositId: props.row.depositId,
          depositName: formData.depositName.trim(),
          payeeId: formData.payeeId ?? null,
          interestCategoryId: formData.interestCategoryId ?? null,
          remark: formData.remark ?? ""
        };

    await modifyDepositApi(payload);
    message("存单修改已保存", { type: "success" });
    visible.value = false;
    emit("success");
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "保存修改失败", { type: "error" });
    }
  } finally {
    submitting.value = false;
  }
}
</script>
