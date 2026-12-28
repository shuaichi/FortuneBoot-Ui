<template>
  <el-dialog
    v-model="visible"
    :title="maturedResult ? '存单到期结清与一键续存' : '确认存单分期入账'"
    width="540px"
    destroy-on-close
    append-to-body
  >
    <template v-if="!maturedResult">
      <div
        class="mb-4 rounded-lg border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-lighter)] p-3.5 text-sm"
      >
        <div class="font-semibold text-[var(--el-text-color-primary)] mb-2">
          {{ deposit?.depositName || "存单" }} · 第
          {{ installment?.seq ?? "-" }} 期
        </div>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div>
            <span class="text-[var(--el-text-color-secondary)]"
              >计划付息日：</span
            >
            <span class="font-mono">{{ installment?.dueDate || "-" }}</span>
          </div>
          <div>
            <span class="text-[var(--el-text-color-secondary)]"
              >入账账户：</span
            >
            <span>{{ deposit?.bankAccountName || "-" }}</span>
          </div>
          <div>
            <span class="text-[var(--el-text-color-secondary)]"
              >本期利息：</span
            >
            <span
              class="font-semibold"
              style="color: var(--fortune-income-color)"
            >
              {{
                formatMoneyByCurrency(
                  installment?.interestAmount ?? 0,
                  currencyCode
                )
              }}
            </span>
          </div>
          <div v-if="Number(installment?.principalAmount ?? 0) > 0">
            <span class="text-[var(--el-text-color-secondary)]"
              >到期退回本金：</span
            >
            <span class="font-semibold text-[var(--el-color-primary)]">
              {{
                formatMoneyByCurrency(
                  installment?.principalAmount ?? 0,
                  currencyCode
                )
              }}
            </span>
          </div>
        </div>
      </div>

      <el-form
        ref="formRef"
        :model="formData"
        label-width="116px"
        :rules="rules"
      >
        <el-form-item label="实际到账时间" prop="confirmDate">
          <el-date-picker
            v-model="formData.confirmDate"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择到账时间（精确到秒）"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="入账备注" prop="remark">
          <el-input
            v-model="formData.remark"
            type="textarea"
            :rows="3"
            maxlength="200"
            show-word-limit
            placeholder="选填：如银行派息回单号或实付微调说明（若银行实付几分钱尾差，入账后可在账单页微调）"
          />
        </el-form-item>
      </el-form>
    </template>

    <template v-else>
      <el-result
        icon="success"
        title="本张存单已圆满到期结清"
        :sub-title="`末期利息与本金已全部自动回卡（${deposit?.bankAccountName || '关联储蓄卡'}）。是否立即基于原账户与机构发起续存？`"
      >
        <template #extra>
          <div class="flex flex-col gap-3 w-full max-w-[380px] mx-auto">
            <el-button
              type="primary"
              size="large"
              class="w-full !ml-0"
              @click="handleTriggerRollover('PRINCIPAL_AND_INTEREST')"
            >
              一键续存：本息合计转存（{{
                formatMoneyByCurrency(
                  maturedResult.rolloverPrincipalAndInterest,
                  currencyCode
                )
              }}）
            </el-button>
            <el-button
              type="success"
              plain
              size="large"
              class="w-full !ml-0"
              @click="handleTriggerRollover('PRINCIPAL_ONLY')"
            >
              一键续存：仅本金续存（{{
                formatMoneyByCurrency(
                  maturedResult.rolloverPrincipal,
                  currencyCode
                )
              }}）
            </el-button>
            <el-button class="w-full !ml-0" @click="visible = false">
              暂不续存，完成关闭
            </el-button>
          </div>
        </template>
      </el-result>
    </template>

    <template v-if="!maturedResult" #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        确认入账
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import dayjs from "dayjs";
import {
  confirmDepositInstallmentApi,
  type FortuneDepositConfirmVo
} from "@/api/fortune/deposit";
import { formatMoneyByCurrency } from "@/utils/currency";
import { message } from "@/utils/message";

export interface ConfirmDepositContext {
  bookId: number;
  depositId: number;
  depositName: string;
  currencyCode: string;
  bankAccountId?: number;
  bankAccountName?: string;
  payeeId?: number | null;
  interestCategoryId?: number | null;
  dayCountType?: number;
  termMonths?: number;
  interestType?: number;
  payFrequency?: number | null;
  annualRate?: number;
}

export interface ConfirmInstallmentContext {
  installmentId: number;
  seq: number;
  dueDate: string;
  interestAmount: number;
  principalAmount: number;
}

export interface RolloverPresetPayload {
  depositName: string;
  bankAccountId?: number;
  payeeId?: number | null;
  interestCategoryId?: number | null;
  dayCountType?: number;
  termMonths?: number;
  interestType?: number;
  payFrequency?: number | null;
  annualRate?: number;
  principal: number;
  startDate: string;
}

const props = defineProps<{
  modelValue: boolean;
  deposit: ConfirmDepositContext | null;
  installment: ConfirmInstallmentContext | null;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "success"): void;
  (e: "rollover", payload: RolloverPresetPayload): void;
}>();

const visible = computed({
  get: () => props.modelValue,
  set: v => emit("update:modelValue", v)
});

const currencyCode = computed(() => props.deposit?.currencyCode || "CNY");
const formRef = ref<FormInstance>();
const submitting = ref(false);
const maturedResult = ref<FortuneDepositConfirmVo | null>(null);

const formData = reactive({
  confirmDate: "",
  remark: ""
});

const rules: FormRules = {
  confirmDate: [
    { required: true, message: "请选择实际到账时间", trigger: "change" }
  ]
};

watch(
  () => props.modelValue,
  open => {
    if (open) {
      maturedResult.value = null;
      formData.confirmDate = dayjs().format("YYYY-MM-DD HH:mm:ss");
      formData.remark = "";
    }
  },
  { immediate: true }
);

async function handleSubmit() {
  if (!props.deposit || !props.installment || submitting.value) return;
  await formRef.value?.validate();
  submitting.value = true;
  try {
    const res = await confirmDepositInstallmentApi({
      bookId: props.deposit.bookId,
      depositId: props.deposit.depositId,
      installmentId: props.installment.installmentId,
      confirmDate: formData.confirmDate,
      remark: formData.remark?.trim() || undefined
    });
    message("期次确认入账成功", { type: "success" });
    emit("success");
    if (res.data?.matured) {
      maturedResult.value = res.data;
    } else {
      visible.value = false;
    }
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "确认入账失败", { type: "error" });
    }
  } finally {
    submitting.value = false;
  }
}

function handleTriggerRollover(
  mode: "PRINCIPAL_ONLY" | "PRINCIPAL_AND_INTEREST"
) {
  if (!props.deposit || !maturedResult.value) return;
  const principal =
    mode === "PRINCIPAL_AND_INTEREST"
      ? Number(maturedResult.value.rolloverPrincipalAndInterest)
      : Number(maturedResult.value.rolloverPrincipal);
  const nextStart = dayjs(formData.confirmDate || new Date()).format(
    "YYYY-MM-DD"
  );
  const payload: RolloverPresetPayload = {
    depositName: `${props.deposit.depositName}-续存`,
    bankAccountId: props.deposit.bankAccountId,
    payeeId: props.deposit.payeeId ?? null,
    interestCategoryId: props.deposit.interestCategoryId ?? null,
    dayCountType: props.deposit.dayCountType,
    termMonths: props.deposit.termMonths,
    interestType: props.deposit.interestType,
    payFrequency: props.deposit.payFrequency ?? null,
    annualRate: props.deposit.annualRate,
    principal,
    startDate: nextStart
  };
  visible.value = false;
  emit("rollover", payload);
}
</script>
