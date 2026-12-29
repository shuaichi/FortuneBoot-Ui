<template>
  <el-dialog
    v-model="visible"
    :title="rolloverPreset ? '存单到期一键续存' : '新建定期存单'"
    width="940px"
    top="5vh"
    destroy-on-close
    append-to-body
  >
    <el-alert
      v-if="rolloverPreset"
      type="success"
      show-icon
      :closable="false"
      class="mb-4"
      title="已自动带入原到期存单的储蓄账户、发卡机构、计息基准与续存金额，您可直接调整新利率或期限后确认建单。"
    />

    <el-form ref="formRef" :model="formData" label-width="116px" :rules="rules">
      <el-form-item label="入账方式" prop="fundingMode">
        <div class="grid grid-cols-2 gap-3 w-full">
          <div
            v-for="opt in DEPOSIT_FUNDING_MODE_OPTIONS"
            :key="opt.value"
            class="cursor-pointer rounded-lg border p-3 transition-all"
            :class="
              formData.fundingMode === opt.value
                ? 'border-[var(--el-color-primary)] bg-[var(--el-color-primary-light-9)]'
                : 'border-[var(--el-border-color)] hover:border-[var(--el-color-primary-light-5)]'
            "
            @click="handleFundingModeSelect(opt.value)"
          >
            <div class="flex items-center justify-between">
              <span class="font-semibold text-sm">{{ opt.label }}</span>
              <el-tag
                size="small"
                :type="opt.value === 1 ? 'primary' : 'warning'"
              >
                {{ opt.shortLabel }}
              </el-tag>
            </div>
            <div class="text-xs text-[var(--el-text-color-secondary)] mt-1">
              {{ opt.desc }}
            </div>
          </div>
        </div>
      </el-form-item>

      <el-form-item
        v-if="formData.fundingMode === 2"
        label="历史期次处理"
        prop="markHistoricalInstallmentsSettled"
      >
        <div class="flex items-center gap-3">
          <el-switch v-model="formData.markHistoricalInstallmentsSettled" />
          <span class="text-xs text-[var(--el-text-color-secondary)]">
            将起存日至今日前的历史纯利息期次自动标为「既往已结」，避免补录老存单后生成大量陈旧待确认提醒
          </span>
        </div>
      </el-form-item>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="关联储蓄账户" prop="bankAccountId">
            <el-select
              v-model="formData.bankAccountId"
              filterable
              placeholder="请选择资金划出/收息活期账户"
              style="width: 100%"
              @change="handleBankAccountChange"
            >
              <el-option
                v-for="acc in checkingAccounts"
                :key="acc.accountId"
                :label="`${acc.accountName} (${acc.currencyCode || 'CNY'})`"
                :value="acc.accountId"
              >
                <div class="flex items-center justify-between w-full gap-2">
                  <span class="flex items-center truncate">
                    <IconifyIconOnline
                      :icon="getAccountIcon(acc)"
                      class="mr-1.5 shrink-0"
                    />
                    <span class="truncate">{{ acc.accountName }}</span>
                  </span>
                  <span
                    class="text-xs font-mono text-[var(--el-text-color-secondary)] shrink-0"
                  >
                    {{ formatMoneyByCurrency(acc.balance, acc.currencyCode) }}
                  </span>
                </div>
              </el-option>
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="存单名称" prop="depositName">
            <el-input
              v-model="formData.depositName"
              maxlength="50"
              clearable
              placeholder="选填：留空自动按 机构/账户+存期 生成"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item
            :label="`存入本金 (${selectedCurrency})`"
            prop="principal"
          >
            <div class="w-full">
              <el-input-number
                v-model="formData.principal"
                :min="0.01"
                :precision="2"
                :step="1000"
                :controls="false"
                placeholder="请输入存单本金"
                style="width: 100%"
              />
              <div
                v-if="cnyUppercaseHint"
                class="text-xs text-[var(--el-color-primary)] mt-1 font-serif"
              >
                {{ cnyUppercaseHint }}
              </div>
            </div>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="执行年利率(%)" prop="annualRate">
            <el-input-number
              v-model="formData.annualRate"
              :min="0.0001"
              :max="30"
              :precision="4"
              :step="0.05"
              placeholder="支持最高 4 位小数（如 2.4000）"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="20">
        <el-col :span="12">
          <el-form-item label="起存日期" prop="startDate">
            <el-date-picker
              v-model="formData.startDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择起存日"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="存期(月)" prop="termMonths">
            <div class="w-full">
              <el-input-number
                v-model="formData.termMonths"
                :min="1"
                :max="240"
                :step="1"
                style="width: 100%"
              />
              <div class="mt-2 flex flex-wrap gap-1.5 leading-normal">
                <el-tag
                  v-for="p in DEPOSIT_TERM_PRESETS"
                  :key="p.months"
                  size="small"
                  class="cursor-pointer"
                  :effect="formData.termMonths === p.months ? 'dark' : 'plain'"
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
          <el-form-item label="计息日基准" prop="dayCountType">
            <el-select
              v-model="formData.dayCountType"
              style="width: 100%"
              @change="dayCountManuallySet = true"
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
        <el-col :span="12">
          <el-form-item label="付息方式" prop="interestType">
            <el-select
              v-model="formData.interestType"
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
      </el-row>

      <el-row v-if="formData.interestType === 2" :gutter="20">
        <el-col :span="12">
          <el-form-item label="付息频率" prop="payFrequency">
            <el-select v-model="formData.payFrequency" style="width: 100%">
              <el-option
                v-for="opt in DEPOSIT_PAY_FREQUENCY_OPTIONS"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="固定付息日" prop="payDay">
            <div class="w-full">
              <el-input-number
                v-model="formData.payDay"
                :min="1"
                :max="31"
                placeholder="选填 1~31（留空按起存日对日）"
                style="width: 100%"
              />
              <div
                v-if="customPayDayHint"
                data-testid="custom-payday-hint"
                class="mt-1.5 text-xs leading-snug text-[var(--fortune-focus-blue,#0059d6)]"
              >
                {{ customPayDayHint }}
              </div>
            </div>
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
              placeholder="选填：绑定交易对象以便统计各银行利息"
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
              placeholder="留空自动匹配/创建「理财收益」分类"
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
          placeholder="选填：如纸质存单号、手机银行专属产品说明等"
        />
      </el-form-item>
    </el-form>

    <div
      v-loading="previewLoading"
      class="mt-2 rounded-xl border border-[var(--el-border-color)] bg-[var(--el-fill-color-blank)] p-3.5"
    >
      <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div class="text-sm font-semibold">派息与到期还本计划实时预览</div>
        <div v-if="previewData" class="flex items-center gap-4 text-xs">
          <span>
            到期日：<strong class="font-mono">{{
              previewData.maturityDate
            }}</strong>
          </span>
          <span>
            总期数：<strong>{{ previewData.installmentCount }} 期</strong>
          </span>
          <span>
            预计总利息：<strong
              class="font-mono"
              style="color: var(--fortune-income-color)"
              >{{
                formatMoneyByCurrency(
                  previewData.totalInterest,
                  selectedCurrency
                )
              }}</strong
            >
          </span>
          <span>
            到期本息：<strong
              class="font-mono text-[var(--el-color-primary)]"
              >{{
                formatMoneyByCurrency(
                  (Number(formData.principal) || 0) +
                    (Number(previewData.totalInterest) || 0),
                  selectedCurrency
                )
              }}</strong
            >
          </span>
        </div>
      </div>

      <el-table
        v-if="previewData?.installments?.length"
        :data="previewData.installments"
        size="small"
        border
        max-height="210"
      >
        <el-table-column label="期次" width="72" align="center">
          <template #default="{ row }">第 {{ row.seq }} 期</template>
        </el-table-column>
        <el-table-column label="计息区间" min-width="195" align="center">
          <template #default="{ row }">
            <span class="font-mono text-xs"
              >{{ row.periodStart }} ~ {{ row.dueDate }}</span
            >
          </template>
        </el-table-column>
        <el-table-column
          label="计息天数"
          prop="days"
          width="88"
          align="center"
        />
        <el-table-column label="预计利息" min-width="125" align="right">
          <template #default="{ row }">
            <span class="font-mono" style="color: var(--fortune-income-color)">
              {{ formatMoneyByCurrency(row.interestAmount, selectedCurrency) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="到期还本" min-width="130" align="right">
          <template #default="{ row }">
            <span v-if="Number(row.principalAmount) > 0" class="font-mono">
              {{ formatMoneyByCurrency(row.principalAmount, selectedCurrency) }}
            </span>
            <span v-else class="text-[var(--el-text-color-placeholder)]"
              >-</span
            >
          </template>
        </el-table-column>
        <el-table-column label="初始状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="row.status === 4 ? 'info' : 'primary'"
              effect="plain"
            >
              {{ row.statusDesc || (row.status === 4 ? "既往已结" : "待确认") }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
      <div
        v-else
        class="text-xs text-center text-[var(--el-text-color-secondary)] py-4"
      >
        填写本金、年利率、起存日与存期后即可实时预览每期派息明细
      </div>
    </div>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        {{ rolloverPreset ? "确认续存建单" : "确认新建存单" }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import dayjs from "dayjs";
import {
  addDepositApi,
  previewDepositSchedule,
  type DepositSchedulePreviewVo
} from "@/api/fortune/deposit";
import type { AccountVo } from "@/api/fortune/account";
import type { PayeeVo } from "@/api/fortune/payee";
import type { CategoryVo } from "@/api/fortune/category";
import {
  defaultDayCountByCurrency,
  isHeterogeneousDepositPayDay,
  resolveRecommendedDayCountType,
  DEPOSIT_DAY_COUNT_OPTIONS,
  DEPOSIT_FUNDING_MODE_OPTIONS,
  DEPOSIT_INTEREST_TYPE_OPTIONS,
  DEPOSIT_PAY_FREQUENCY_OPTIONS,
  DEPOSIT_TERM_PRESETS
} from "@/utils/depositContract";
import { formatMoneyByCurrency } from "@/utils/currency";
import { toChineseFinancialUppercase } from "@/utils/chineseCurrency";
import { getAccountIcon } from "@/utils/accountIcon";
import { IconifyIconOnline } from "@/components/ReIcon";
import { message } from "@/utils/message";
import type { RolloverPresetPayload } from "./deposit-confirm-dialog.vue";

const props = defineProps<{
  modelValue: boolean;
  bookId: number;
  accounts: AccountVo[];
  payeeOptions: PayeeVo[];
  incomeCategoryOptions: CategoryVo[];
  rolloverPreset?: RolloverPresetPayload | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "success"): void;
}>();

const visible = computed({
  get: () => props.modelValue,
  set: v => emit("update:modelValue", v)
});

const checkingAccounts = computed(() =>
  (props.accounts ?? []).filter(
    acc => Number(acc.accountType) === 1 && acc.enable !== false
  )
);

const formRef = ref<FormInstance>();
const previewLoading = ref(false);
const submitting = ref(false);
const previewData = ref<DepositSchedulePreviewVo | null>(null);
const dayCountManuallySet = ref(false);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let cachedRequestKey = "";
let cachedRequestId = "";

const formData = reactive({
  depositName: "",
  fundingMode: 1,
  markHistoricalInstallmentsSettled: true,
  bankAccountId: undefined as number | undefined,
  payeeId: null as number | null,
  interestCategoryId: null as number | null,
  dayCountType: 1,
  principal: 10000 as number | undefined,
  annualRate: 2.0 as number | undefined,
  startDate: dayjs().format("YYYY-MM-DD"),
  termMonths: 12,
  interestType: 1,
  payFrequency: 1 as number | null,
  payDay: undefined as number | undefined,
  remark: ""
});

const selectedAccount = computed(() =>
  checkingAccounts.value.find(
    acc => Number(acc.accountId) === Number(formData.bankAccountId)
  )
);

const selectedCurrency = computed(
  () => selectedAccount.value?.currencyCode || "CNY"
);

const cnyUppercaseHint = computed(() =>
  toChineseFinancialUppercase(formData.principal, selectedCurrency.value)
);

const isCustomPayDay = computed(() =>
  isHeterogeneousDepositPayDay(
    formData.interestType,
    formData.startDate,
    formData.payDay
  )
);

const customPayDayHint = computed(() => {
  if (!isCustomPayDay.value) return "";
  if (Number(formData.dayCountType) === 3) {
    return `首期将于次月/下一周期固定付息日（${formData.payDay} 日）合并计息结付，已自动推荐银行异日付息通用的实际天数 (Actual/360)。`;
  }
  return `首期将于次月/下一周期固定付息日（${formData.payDay} 日）合并计息结付（30/360 基准下到期末期自动找平全期总息）。`;
});

const rules: FormRules = {
  bankAccountId: [
    { required: true, message: "请选择关联储蓄卡账户", trigger: "change" }
  ],
  principal: [{ required: true, message: "请输入存单本金", trigger: "blur" }],
  annualRate: [{ required: true, message: "请输入年利率", trigger: "blur" }],
  startDate: [{ required: true, message: "请选择起存日期", trigger: "change" }],
  termMonths: [{ required: true, message: "请输入存期月数", trigger: "blur" }],
  interestType: [
    { required: true, message: "请选择付息方式", trigger: "change" }
  ]
};

function generateUuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `dep-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function handleFundingModeSelect(val: number) {
  formData.fundingMode = val;
}

function syncRecommendedDayCount(currencyOverride?: string | null) {
  if (dayCountManuallySet.value) return;
  formData.dayCountType = resolveRecommendedDayCountType({
    currencyCode: currencyOverride ?? selectedCurrency.value,
    interestType: formData.interestType,
    startDate: formData.startDate,
    payDay: formData.payDay
  });
}

function handleBankAccountChange(accountId: number) {
  const acc = checkingAccounts.value.find(
    a => Number(a.accountId) === Number(accountId)
  );
  if (acc) {
    syncRecommendedDayCount(acc.currencyCode);
  }
}

function handleInterestTypeChange(val: number) {
  if (val === 1) {
    formData.payFrequency = null;
    formData.payDay = undefined;
  } else if (!formData.payFrequency) {
    formData.payFrequency = 1;
  }
}

function initForm() {
  cachedRequestKey = "";
  cachedRequestId = "";
  dayCountManuallySet.value = false;

  if (props.rolloverPreset) {
    const preset = props.rolloverPreset;
    formData.depositName = preset.depositName || "";
    formData.fundingMode = 1;
    formData.markHistoricalInstallmentsSettled = true;
    formData.bankAccountId =
      preset.bankAccountId ?? checkingAccounts.value[0]?.accountId;
    formData.payeeId = preset.payeeId ?? null;
    formData.interestCategoryId = preset.interestCategoryId ?? null;
    formData.principal = preset.principal;
    formData.annualRate = preset.annualRate ?? 2.0;
    formData.startDate = preset.startDate || dayjs().format("YYYY-MM-DD");
    formData.termMonths = preset.termMonths ?? 12;
    formData.interestType = preset.interestType ?? 1;
    formData.payFrequency =
      preset.interestType === 2 ? (preset.payFrequency ?? 1) : null;
    formData.payDay = undefined;
    formData.dayCountType =
      preset.dayCountType ??
      defaultDayCountByCurrency(selectedAccount.value?.currencyCode);
    dayCountManuallySet.value = preset.dayCountType != null;
    formData.remark = "到期一键续存生成";
  } else {
    const firstAcc = checkingAccounts.value[0];
    formData.depositName = "";
    formData.fundingMode = 1;
    formData.markHistoricalInstallmentsSettled = true;
    formData.bankAccountId = firstAcc?.accountId;
    formData.payeeId = null;
    formData.interestCategoryId = null;
    formData.dayCountType = defaultDayCountByCurrency(firstAcc?.currencyCode);
    formData.principal = 10000;
    formData.annualRate = 2.0;
    formData.startDate = dayjs().format("YYYY-MM-DD");
    formData.termMonths = 12;
    formData.interestType = 1;
    formData.payFrequency = null;
    formData.payDay = undefined;
    formData.remark = "";
  }
  fetchSchedulePreview();
}

async function fetchSchedulePreview() {
  if (
    !props.bookId ||
    !formData.principal ||
    Number(formData.principal) <= 0 ||
    !formData.annualRate ||
    Number(formData.annualRate) <= 0 ||
    !formData.startDate ||
    !formData.termMonths ||
    !formData.interestType ||
    (formData.interestType === 2 && !formData.payFrequency)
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

function schedulePreview() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    fetchSchedulePreview();
  }, 300);
}

watch(
  () => props.modelValue,
  open => {
    if (open) {
      initForm();
    }
  },
  { immediate: true }
);

watch(
  () => [formData.interestType, formData.startDate, formData.payDay],
  () => {
    syncRecommendedDayCount();
  }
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
    if (props.modelValue) {
      schedulePreview();
    }
  }
);

onBeforeUnmount(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
});

async function handleSubmit() {
  if (submitting.value || !props.bookId) return;
  await formRef.value?.validate();
  if (!formData.bankAccountId) {
    message("请选择关联储蓄卡账户", { type: "warning" });
    return;
  }

  const basePayload = {
    bookId: props.bookId,
    depositName: formData.depositName?.trim() || undefined,
    bankAccountId: Number(formData.bankAccountId),
    payeeId: formData.payeeId ?? null,
    interestCategoryId: formData.interestCategoryId ?? null,
    fundingMode: Number(formData.fundingMode),
    markHistoricalInstallmentsSettled:
      formData.fundingMode === 2
        ? formData.markHistoricalInstallmentsSettled
        : false,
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
    remark: formData.remark?.trim() || undefined
  };

  const fingerprint = JSON.stringify(basePayload);
  if (fingerprint !== cachedRequestKey || !cachedRequestId) {
    cachedRequestKey = fingerprint;
    cachedRequestId = generateUuid();
  }

  submitting.value = true;
  try {
    await addDepositApi({
      ...basePayload,
      requestId: cachedRequestId
    });
    message(props.rolloverPreset ? "存单续存创建成功" : "定期存单创建成功", {
      type: "success"
    });
    visible.value = false;
    emit("success");
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "创建存单失败", { type: "error" });
    }
  } finally {
    submitting.value = false;
  }
}
</script>
