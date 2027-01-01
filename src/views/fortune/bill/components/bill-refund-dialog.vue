<template>
  <el-dialog
    v-model="visible"
    title="发起关联退款（红字冲销）"
    width="620px"
    destroy-on-close
    append-to-body
    @opened="handleOpened"
  >
    <div
      v-if="originBill"
      class="mb-4 rounded-lg border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-light)] p-3.5"
    >
      <div class="flex items-center justify-between gap-2 mb-2.5">
        <div class="min-w-0 flex items-center gap-2">
          <el-tag size="small" type="danger" effect="plain">原支出单</el-tag>
          <span
            class="font-semibold text-sm truncate text-[var(--el-text-color-primary)]"
            :title="originBill.title"
          >
            {{ originBill.title || `#${originBill.billId}` }}
          </span>
        </div>
        <span class="text-xs text-[var(--el-text-color-secondary)] shrink-0">
          原支付账户：{{ originBill.accountName || "-" }}
        </span>
      </div>
      <div class="grid grid-cols-3 gap-3 text-xs">
        <div
          class="rounded bg-[var(--el-bg-color)] px-3 py-2 border border-[var(--el-border-color-extra-light)]"
        >
          <div class="text-[var(--el-text-color-secondary)] mb-0.5">
            原单金额
          </div>
          <div class="font-mono font-semibold text-sm">
            {{ formatMoneyByCurrency(metrics.originAmount, originCurrency) }}
          </div>
        </div>
        <div
          class="rounded bg-[var(--el-bg-color)] px-3 py-2 border border-[var(--el-border-color-extra-light)]"
        >
          <div class="text-[var(--el-text-color-secondary)] mb-0.5">
            累计已退
          </div>
          <div
            class="font-mono font-semibold text-sm"
            style="color: var(--fortune-amber-color, #d97706)"
          >
            {{ formatMoneyByCurrency(metrics.refundedAmount, originCurrency) }}
          </div>
        </div>
        <div
          class="rounded bg-[var(--el-bg-color)] px-3 py-2 border border-[var(--el-border-color-extra-light)]"
        >
          <div class="text-[var(--el-text-color-secondary)] mb-0.5">
            剩余可退上限
          </div>
          <div
            class="font-mono font-semibold text-sm"
            style="color: var(--fortune-income-color)"
          >
            {{ formatMoneyByCurrency(metrics.remainingAmount, originCurrency) }}
          </div>
        </div>
      </div>
    </div>

    <el-form
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-width="112px"
      status-icon
    >
      <el-form-item label="退款金额" prop="amount">
        <div class="flex items-center gap-2 w-full">
          <el-input-number
            v-model="formData.amount"
            :min="0.01"
            :max="isCrossCurrencyAccount ? undefined : maxSameCurrencyAmount"
            :precision="2"
            :controls="false"
            placeholder="请输入本次退款金额"
            class="flex-1"
            style="width: 100%"
          />
          <el-button
            v-if="!isCrossCurrencyAccount"
            type="primary"
            plain
            class="!ml-0 shrink-0"
            :disabled="metrics.remainingAmount <= 0"
            @click="handleFillFullRemaining"
          >
            全额退回
          </el-button>
        </div>
        <div
          v-if="isCrossCurrencyAccount"
          class="text-xs text-[var(--el-text-color-secondary)] mt-1 leading-relaxed"
        >
          当前退回账户币种（{{ selectedAccountCurrency }}）与原单币种（{{
            originCurrency
          }}）不同，请填写退回账户实际入账的原币金额，服务端将自动折算回原单币种校验剩余可退上限。
        </div>
      </el-form-item>

      <el-form-item label="退回账户" prop="accountId">
        <el-select
          v-model="formData.accountId"
          filterable
          placeholder="默认原路退回原支付账户，支持改选其他入账账户"
          style="width: 100%"
        >
          <el-option
            v-for="item in refundAccountOptions"
            :key="item.accountId"
            :label="
              item.accountId === originBill?.accountId
                ? `${item.accountName}（原支付账户 · ${item.currencyCode || originCurrency}）`
                : `${item.accountName}（${item.currencyCode || bookCurrency}）`
            "
            :value="item.accountId"
          >
            <span class="flex items-center justify-between w-full gap-2">
              <span class="flex items-center min-w-0">
                <IconifyIconOnline
                  :icon="getAccountIcon(item)"
                  class="mr-1.5 shrink-0"
                />
                <span class="truncate">{{ item.accountName }}</span>
              </span>
              <span
                class="text-xs text-[var(--el-text-color-secondary)] shrink-0"
              >
                {{
                  item.accountId === originBill?.accountId
                    ? `原路退回 · ${item.currencyCode || originCurrency}`
                    : item.currencyCode || bookCurrency
                }}
              </span>
            </span>
          </el-option>
        </el-select>
      </el-form-item>

      <el-form-item
        v-if="showBookConvertedAmount"
        label="折算本币额"
        prop="convertedAmount"
      >
        <el-input-number
          v-model="formData.convertedAmount"
          :min="0.01"
          :precision="2"
          :controls="false"
          :placeholder="`可选：折算为账本本位币（${bookCurrency}）金额，留空按汇率自动计算`"
          style="width: 100%"
        />
      </el-form-item>

      <el-form-item label="到账时间" prop="tradeTime">
        <el-date-picker
          v-model="formData.tradeTime"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="请选择真实退款到账时间"
          :clearable="false"
          style="width: 100%"
        />
      </el-form-item>

      <el-form-item label="退款标题" prop="title">
        <el-input
          v-model="formData.title"
          maxlength="50"
          show-word-limit
          placeholder="不填则默认“退款 · 原单标题”"
        />
      </el-form-item>

      <el-form-item label="冲销分类" prop="categoryId">
        <el-tree-select
          v-model="formData.categoryId"
          :data="expenseCategoryOptions"
          :props="categoryTreeProps"
          node-key="categoryId"
          check-strictly
          filterable
          clearable
          :filter-node-method="filterNodeMethod('categoryName')"
          placeholder="留空默认自动按原支出单分类比例红字冲销"
          style="width: 100%"
        >
          <template #default="{ data }">
            <span class="flex items-center">
              <IconifyIconOnline
                :icon="data.icon || 'ep:menu'"
                class="mr-1 shrink-0"
              />
              <span>{{ data.categoryName }}</span>
            </span>
          </template>
        </el-tree-select>
      </el-form-item>

      <div class="grid grid-cols-2 gap-4">
        <el-form-item label="确认入账" prop="confirm">
          <el-switch
            v-model="formData.confirm"
            active-text="已到账"
            inactive-text="待确认"
            inline-prompt
          />
        </el-form-item>
        <el-form-item label="红字冲销统计" prop="include">
          <el-switch
            v-model="formData.include"
            active-text="冲减支出"
            inactive-text="不计统计"
            inline-prompt
          />
        </el-form-item>
      </div>

      <el-form-item label="备注" prop="remark">
        <el-input
          v-model="formData.remark"
          type="textarea"
          :rows="2"
          maxlength="200"
          placeholder="选填：如退货单号、部分退差价说明等"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <div class="flex items-center justify-end gap-2">
        <el-button class="!ml-0" @click="visible = false">取消</el-button>
        <el-button
          type="primary"
          class="!ml-0"
          :loading="submitting"
          @click="handleSubmit"
        >
          确认退款冲销
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import type { FormInstance, FormRules } from "element-plus";
import dayjs from "dayjs";
import Decimal from "decimal.js";
import {
  type BillVo,
  type RefundBillCommand,
  refundBillApi
} from "@/api/fortune/bill";
import { type AccountVo, getEnableAccountList } from "@/api/fortune/account";
import { type CategoryVo, getEnableCategoryList } from "@/api/fortune/category";
import { formatMoneyByCurrency } from "@/utils/currency";
import { getAccountIcon } from "@/utils/accountIcon";
import { IconifyIconOnline } from "@/components/ReIcon";
import { message } from "@/utils/message";
import { categoryTreeProps, filterNodeMethod } from "../utils/helper";
import {
  buildDefaultRefundTitle,
  generateRefundRequestId,
  REFUND_TOLERANCE,
  resolveRefundMetrics
} from "../utils/refund-contract";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    originBill: BillVo | null;
    groupId?: number;
    bookId?: number;
    bookCurrency?: string;
    initialAccounts?: AccountVo[];
  }>(),
  {
    groupId: undefined,
    bookId: undefined,
    bookCurrency: "CNY",
    initialAccounts: () => []
  }
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  success: [newRefundBillId: number];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: val => emit("update:modelValue", val)
});

const formRef = ref<FormInstance>();
const submitting = ref(false);
const accountList = ref<AccountVo[]>([]);
const expenseCategoryOptions = ref<CategoryVo[]>([]);
const requestIdRef = ref<string>("");

const formData = reactive<{
  accountId: number | null;
  amount: number | undefined;
  convertedAmount: number | undefined;
  tradeTime: string;
  title: string;
  categoryId: number | null;
  confirm: boolean;
  include: boolean;
  remark: string;
}>({
  accountId: null,
  amount: undefined,
  convertedAmount: undefined,
  tradeTime: "",
  title: "",
  categoryId: null,
  confirm: true,
  include: true,
  remark: ""
});

const metrics = computed(() => resolveRefundMetrics(props.originBill));

const originCurrency = computed(
  () => props.originBill?.currencyCode || props.bookCurrency || "CNY"
);

const maxSameCurrencyAmount = computed(() =>
  metrics.value.remainingAmount > 0 ? metrics.value.remainingAmount : 0.01
);

const refundAccountOptions = computed(() => {
  const originAccountId = props.originBill?.accountId;
  return accountList.value.filter(
    acc =>
      acc.accountId === originAccountId ||
      Boolean(acc.canIncome) ||
      Boolean(acc.canTransferIn)
  );
});

const selectedAccountCurrency = computed(() => {
  const found = accountList.value.find(
    acc => acc.accountId === formData.accountId
  );
  return found?.currencyCode || originCurrency.value;
});

const isCrossCurrencyAccount = computed(
  () =>
    Boolean(formData.accountId) &&
    selectedAccountCurrency.value !== originCurrency.value
);

const showBookConvertedAmount = computed(
  () =>
    Boolean(formData.accountId) &&
    selectedAccountCurrency.value !== (props.bookCurrency || "CNY")
);

const rules: FormRules = {
  amount: [
    {
      required: true,
      trigger: ["blur", "change"],
      validator: (_rule, value, callback) => {
        if (value == null || Number.isNaN(Number(value))) {
          callback(new Error("请输入退款金额"));
          return;
        }
        const amtDec = new Decimal(String(value));
        if (amtDec.lte(0)) {
          callback(new Error("退款金额必须大于 0"));
          return;
        }
        if (!isCrossCurrencyAccount.value) {
          const remainDec = new Decimal(String(metrics.value.remainingAmount));
          if (amtDec.minus(remainDec).gt(REFUND_TOLERANCE)) {
            callback(new Error("累计退款金额不能超过原支出账单可退余额"));
            return;
          }
        }
        callback();
      }
    }
  ],
  accountId: [
    { required: true, message: "请选择退回账户", trigger: "change" }
  ],
  tradeTime: [
    { required: true, message: "请选择真实到账时间", trigger: "change" }
  ]
};

function handleFillFullRemaining() {
  if (metrics.value.remainingAmount > 0) {
    formData.amount = metrics.value.remainingAmount;
    formRef.value?.clearValidate("amount");
  }
}

async function handleOpened() {
  const bill = props.originBill;
  if (!bill) return;

  requestIdRef.value = generateRefundRequestId();
  const currentMetrics = resolveRefundMetrics(bill);
  formData.accountId = bill.accountId ?? null;
  formData.amount =
    currentMetrics.remainingAmount > 0
      ? currentMetrics.remainingAmount
      : undefined;
  formData.convertedAmount = undefined;
  formData.tradeTime = dayjs().format("YYYY-MM-DD HH:mm:ss");
  formData.title = buildDefaultRefundTitle(bill.title);
  formData.categoryId = null;
  formData.confirm = true;
  formData.include = bill.include !== false;
  formData.remark = "";
  formRef.value?.clearValidate();

  const targetBookId = bill.bookId ?? props.bookId;
  try {
    const tasks: Promise<void>[] = [];
    if (props.groupId) {
      tasks.push(
        getEnableAccountList(props.groupId).then(res => {
          accountList.value = res.data ?? props.initialAccounts ?? [];
        })
      );
    } else {
      accountList.value = props.initialAccounts ?? [];
    }
    if (targetBookId) {
      tasks.push(
        getEnableCategoryList(targetBookId, 1).then(res => {
          expenseCategoryOptions.value = res.data ?? [];
        })
      );
    }
    await Promise.all(tasks);
    if (
      bill.accountId != null &&
      !accountList.value.some(item => item.accountId === bill.accountId)
    ) {
      accountList.value = [
        {
          accountId: bill.accountId,
          accountName: bill.accountName || `#${bill.accountId}`,
          currencyCode: bill.currencyCode || props.bookCurrency,
          canExpense: true,
          canIncome: true,
          canTransferOut: true,
          canTransferIn: true,
          include: true,
          enable: true
        },
        ...accountList.value
      ];
    }
  } catch {
    accountList.value = props.initialAccounts ?? [];
  }
}

async function handleSubmit() {
  if (submitting.value || !props.originBill) return;
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  const bill = props.originBill;
  const targetBookId = Number(bill.bookId ?? props.bookId);
  const payload: RefundBillCommand = {
    bookId: targetBookId,
    refundOfBillId: Number(bill.billId),
    accountId: formData.accountId ?? bill.accountId ?? null,
    amount: Number(formData.amount),
    convertedAmount:
      showBookConvertedAmount.value && formData.convertedAmount != null
        ? Number(formData.convertedAmount)
        : undefined,
    tradeTime: formData.tradeTime,
    title:
      formData.title?.trim() || buildDefaultRefundTitle(bill.title),
    categoryId: formData.categoryId ?? undefined,
    confirm: formData.confirm,
    include: formData.include,
    remark: formData.remark?.trim() || "",
    requestId: requestIdRef.value || generateRefundRequestId()
  };

  submitting.value = true;
  try {
    const res = await refundBillApi(payload);
    message("退款红字冲销入账成功", { type: "success" });
    visible.value = false;
    emit("success", Number(res?.data ?? 0));
  } catch (err: unknown) {
    // 若参数报错导致重试，刷新 requestId 以免命中 409 payload 冲突
    requestIdRef.value = generateRefundRequestId();
    if (err instanceof Error && err.message) {
      message(err.message, { type: "error" });
    }
  } finally {
    submitting.value = false;
  }
}

defineExpose({
  formData,
  metrics,
  handleFillFullRemaining,
  handleOpened,
  handleSubmit
});
</script>
