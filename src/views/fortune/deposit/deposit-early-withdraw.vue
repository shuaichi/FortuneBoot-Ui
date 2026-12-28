<template>
  <el-dialog
    v-model="visible"
    title="存单提前支取精算与结算"
    width="720px"
    destroy-on-close
    append-to-body
  >
    <el-alert
      type="warning"
      show-icon
      :closable="false"
      class="mb-4"
      title="提前支取属于不可逆终态操作：系统将退回存单本金至关联储蓄卡、按挂牌活期利率重算利息（必要时自动生成负收入流水冲回已派发定期利息），并将剩余未到期期次作废。"
    />

    <div
      v-if="deposit"
      class="mb-4 rounded-lg border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-lighter)] p-3 text-xs grid grid-cols-3 gap-2"
    >
      <div>
        <span class="text-[var(--el-text-color-secondary)]">存单名称：</span>
        <span class="font-semibold">{{ deposit.depositName }}</span>
      </div>
      <div>
        <span class="text-[var(--el-text-color-secondary)]">存单本金：</span>
        <span class="font-mono font-semibold">
          {{ formatMoneyByCurrency(deposit.principal, deposit.currencyCode) }}
        </span>
      </div>
      <div>
        <span class="text-[var(--el-text-color-secondary)]">原定年利率：</span>
        <span class="font-mono">{{
          formatAnnualRate(deposit.annualRate)
        }}</span>
      </div>
      <div>
        <span class="text-[var(--el-text-color-secondary)]">起存日：</span>
        <span class="font-mono">{{ deposit.startDate }}</span>
      </div>
      <div>
        <span class="text-[var(--el-text-color-secondary)]">原到期日：</span>
        <span class="font-mono">{{ deposit.maturityDate }}</span>
      </div>
      <div>
        <span class="text-[var(--el-text-color-secondary)]">已确认落袋：</span>
        <span class="font-mono" style="color: var(--fortune-income-color)">
          {{
            formatMoneyByCurrency(
              deposit.receivedInterest,
              deposit.currencyCode
            )
          }}
        </span>
      </div>
    </div>

    <el-form
      ref="formRef"
      :model="formData"
      label-width="156px"
      :rules="rules"
      class="mb-3 early-withdraw-form"
    >
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="提前支取日期" prop="withdrawDate">
            <el-date-picker
              v-model="formData.withdrawDate"
              type="date"
              value-format="YYYY-MM-DD"
              :disabled-date="isWithdrawDateDisabled"
              placeholder="选择支取日期"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="活期挂牌年利率(%)" prop="demandAnnualRate">
            <el-input-number
              v-model="formData.demandAnnualRate"
              :min="0"
              :max="30"
              :precision="4"
              :step="0.05"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="扣回已派发定期利息">
        <div class="flex items-center gap-3">
          <el-switch v-model="formData.recoverPaidInterest" />
          <span class="text-xs text-[var(--el-text-color-secondary)]">
            国内银行周期付息存单提前支取时默认全额按活期重算并倒扣已发利息
          </span>
        </div>
      </el-form-item>
      <el-form-item label="支取备注" prop="remark">
        <el-input
          v-model="formData.remark"
          maxlength="200"
          show-word-limit
          placeholder="选填：提前支取用途或银行柜面凭证摘要"
        />
      </el-form-item>
    </el-form>

    <div
      v-loading="previewLoading"
      class="rounded-xl border border-[var(--el-border-color)] p-4 bg-[var(--el-bg-color-page)]"
    >
      <div
        class="text-xs font-semibold text-[var(--el-text-color-secondary)] mb-3"
      >
        实时提前支取结算精算预览
      </div>
      <div v-if="preview" class="grid grid-cols-3 gap-3 text-sm">
        <div class="p-2.5 rounded-lg bg-[var(--el-bg-color)]">
          <div class="text-xs text-[var(--el-text-color-secondary)]">
            实际持有天数
          </div>
          <div class="font-mono font-semibold mt-1">
            {{ preview.heldDays }} 天
            <span
              class="text-xs font-normal text-[var(--el-text-color-secondary)]"
            >
              (基数 {{ preview.demandYearDays }})
            </span>
          </div>
        </div>
        <div class="p-2.5 rounded-lg bg-[var(--el-bg-color)]">
          <div class="text-xs text-[var(--el-text-color-secondary)]">
            原计划总利息
          </div>
          <div class="font-mono font-semibold mt-1">
            {{
              formatMoneyByCurrency(
                preview.plannedTotalInterest,
                preview.currencyCode
              )
            }}
          </div>
        </div>
        <div class="p-2.5 rounded-lg bg-[var(--el-bg-color)]">
          <div class="text-xs text-[var(--el-text-color-secondary)]">
            按活期重算利息
          </div>
          <div
            class="font-mono font-semibold mt-1"
            style="color: var(--fortune-income-color)"
          >
            {{
              formatMoneyByCurrency(
                preview.demandInterest,
                preview.currencyCode
              )
            }}
          </div>
        </div>
        <div class="p-2.5 rounded-lg bg-[var(--el-bg-color)]">
          <div class="text-xs text-[var(--el-text-color-secondary)]">
            提前支取利息损失
          </div>
          <div class="font-mono font-semibold mt-1 text-amber-600">
            {{
              formatMoneyByCurrency(preview.lossInterest, preview.currencyCode)
            }}
          </div>
        </div>
        <div class="p-2.5 rounded-lg bg-[var(--el-bg-color)]">
          <div class="text-xs text-[var(--el-text-color-secondary)]">
            本次利息结算差额
          </div>
          <div
            class="font-mono font-semibold mt-1"
            :style="{
              color:
                Number(preview.settlementInterestDelta) < 0
                  ? 'var(--fortune-expense-color)'
                  : 'var(--fortune-income-color)'
            }"
          >
            {{
              formatMoneyByCurrency(
                preview.settlementInterestDelta,
                preview.currencyCode,
                { showPlus: true }
              )
            }}
          </div>
        </div>
        <div
          class="p-2.5 rounded-lg border border-[var(--el-color-primary-light-5)] bg-[var(--el-color-primary-light-9)]"
        >
          <div class="text-xs text-[var(--el-color-primary)]">
            本次实际回卡总额
          </div>
          <div class="font-mono font-bold mt-1 text-[var(--el-color-primary)]">
            {{
              formatMoneyByCurrency(preview.actualReceipt, preview.currencyCode)
            }}
          </div>
        </div>
      </div>
      <div
        v-else
        class="text-xs text-center text-[var(--el-text-color-secondary)] py-4"
      >
        请选择有效的提前支取日期查看结算明细
      </div>
    </div>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button
        type="danger"
        :loading="submitting"
        :disabled="!preview"
        @click="handleSubmit"
      >
        确认提前支取并入账
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { ElMessageBox, type FormInstance, type FormRules } from "element-plus";
import dayjs from "dayjs";
import {
  earlyWithdrawDepositApi,
  previewDepositEarlyWithdrawApi,
  type FortuneDepositEarlyWithdrawPreviewVo,
  type FortuneDepositListVo
} from "@/api/fortune/deposit";
import { formatMoneyByCurrency } from "@/utils/currency";
import { formatAnnualRate } from "@/utils/chineseCurrency";
import { message } from "@/utils/message";

const props = defineProps<{
  modelValue: boolean;
  deposit: FortuneDepositListVo | null;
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
const previewLoading = ref(false);
const submitting = ref(false);
const preview = ref<FortuneDepositEarlyWithdrawPreviewVo | null>(null);
let debounceTimer: ReturnType<typeof setTimeout> | null = null;

const formData = reactive({
  withdrawDate: "",
  demandAnnualRate: 0.35,
  recoverPaidInterest: true,
  remark: ""
});

const rules: FormRules = {
  withdrawDate: [
    { required: true, message: "请选择提前支取日期", trigger: "change" }
  ],
  demandAnnualRate: [
    { required: true, message: "请输入活期年利率", trigger: "blur" }
  ]
};

function resolveDefaultWithdrawDate(dep: FortuneDepositListVo): string {
  const today = dayjs().format("YYYY-MM-DD");
  if (today < dep.startDate) return dep.startDate;
  if (today >= dep.maturityDate) {
    const dayBeforeMaturity = dayjs(dep.maturityDate)
      .subtract(1, "day")
      .format("YYYY-MM-DD");
    return dayBeforeMaturity < dep.startDate
      ? dep.startDate
      : dayBeforeMaturity;
  }
  return today;
}

function isWithdrawDateDisabled(d: Date): boolean {
  if (!props.deposit) return false;
  const ds = dayjs(d).format("YYYY-MM-DD");
  return ds < props.deposit.startDate || ds >= props.deposit.maturityDate;
}

async function fetchPreview() {
  if (
    !props.deposit ||
    !formData.withdrawDate ||
    formData.demandAnnualRate == null
  ) {
    preview.value = null;
    return;
  }
  previewLoading.value = true;
  try {
    const res = await previewDepositEarlyWithdrawApi({
      bookId: props.deposit.bookId,
      depositId: props.deposit.depositId,
      withdrawDate: formData.withdrawDate,
      demandAnnualRate: Number(formData.demandAnnualRate),
      recoverPaidInterest: formData.recoverPaidInterest
    });
    preview.value = res.data;
  } catch {
    preview.value = null;
  } finally {
    previewLoading.value = false;
  }
}

function schedulePreview() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    fetchPreview();
  }, 300);
}

watch(
  () => props.modelValue,
  open => {
    if (open && props.deposit) {
      formData.withdrawDate = resolveDefaultWithdrawDate(props.deposit);
      formData.demandAnnualRate = 0.35;
      formData.recoverPaidInterest = true;
      formData.remark = "";
      preview.value = null;
      fetchPreview();
    }
  },
  { immediate: true }
);

watch(
  () => [
    formData.withdrawDate,
    formData.demandAnnualRate,
    formData.recoverPaidInterest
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
  if (!props.deposit || !preview.value || submitting.value) return;
  await formRef.value?.validate();

  const deltaText = formatMoneyByCurrency(
    preview.value.settlementInterestDelta,
    preview.value.currencyCode,
    { showPlus: true }
  );
  const receiptText = formatMoneyByCurrency(
    preview.value.actualReceipt,
    preview.value.currencyCode
  );
  try {
    await ElMessageBox.confirm(
      `确认提前支取【${props.deposit.depositName}】吗？本次利息结算差额 ${deltaText}，实际回卡总额 ${receiptText}，操作提交后不可撤销。`,
      "提前支取最终确认",
      {
        confirmButtonText: "确认支取",
        cancelButtonText: "返回核对",
        type: "warning"
      }
    );
  } catch {
    return;
  }

  submitting.value = true;
  try {
    await earlyWithdrawDepositApi({
      bookId: props.deposit.bookId,
      depositId: props.deposit.depositId,
      withdrawDate: formData.withdrawDate,
      demandAnnualRate: Number(formData.demandAnnualRate),
      recoverPaidInterest: formData.recoverPaidInterest,
      remark: formData.remark?.trim() || undefined
    });
    message("存单提前支取已入账完成", { type: "success" });
    visible.value = false;
    emit("success");
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "提前支取失败", { type: "error" });
    }
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped lang="scss">
.early-withdraw-form {
  :deep(.el-form-item__label) {
    white-space: nowrap;
  }
}
</style>
