<template>
  <div class="order-summary-wrapper">
    <div class="order-summary-grid">
      <el-card
        v-for="card in cards"
        :key="card.type"
        class="order-summary-card"
        :class="{ 'is-active': activeType === card.type }"
        :style="{ '--order-summary-accent': card.accent }"
        shadow="never"
        @click="emit('select-type', card.type)"
      >
        <div class="summary-header">
          <div class="flex items-center gap-2 min-w-0">
            <el-tag size="small" :type="card.tagType" effect="light">
              {{ card.badge }}
            </el-tag>
            <span class="summary-title">{{ card.label }}</span>
          </div>
          <span class="summary-count">{{ card.countText }}</span>
        </div>
        <div class="summary-amount">
          <span class="summary-currency">{{ currencyCode }}</span>
          <span>{{ card.amount }}</span>
        </div>
        <div class="summary-hint">{{ card.scenarioHint }}</div>
        <div class="summary-sub">
          <span>逾期未结清 {{ card.overdueAmount }}</span>
        </div>
      </el-card>
    </div>

    <div
      v-if="reviewRequiredCount > 0"
      class="review-summary-tip flex flex-wrap items-center justify-between gap-2"
    >
      <span>
        当前账本有 <strong>{{ reviewRequiredCount }}</strong>
        张单据处于「待核对」状态，点开对应单据点击「一键确认核对」即可纳入上方已核对统计。
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { FinanceOrderSummaryVo } from "@/api/fortune/finance-order-v2";
import { useFinanceColor } from "@/utils/financeColor";
import {
  ORDER_TYPE,
  ORDER_TYPE_META,
  type OrderType
} from "./utils/order-contract";
import { formatOrderAmountText } from "./utils/order-money";

const props = defineProps<{
  summary?: FinanceOrderSummaryVo | null;
  activeType?: OrderType | null;
}>();

const emit = defineEmits<{
  (e: "select-type", type: OrderType): void;
}>();

const { incomeColor, expenseColor } = useFinanceColor();

const currencyCode = computed(() => props.summary?.currencyCode || "CNY");
const reviewRequiredCount = computed(
  () => props.summary?.reviewRequiredCount ?? 0
);

const cards = computed(() => [
  {
    type: ORDER_TYPE.EXPENSE_CLAIM,
    badge: "报销单",
    tagType: "primary" as const,
    label: "待报销总额",
    scenarioHint: ORDER_TYPE_META[ORDER_TYPE.EXPENSE_CLAIM].scenarioHint,
    amount: formatOrderAmountText(props.summary?.reimbursementAmount, {
      emptyText: "0.00"
    }),
    countText: `${props.summary?.reimbursementCount ?? 0} 单`,
    overdueAmount: formatOrderAmountText(
      props.summary?.overdueReimbursementAmount,
      { emptyText: "0.00" }
    ),
    accent: "#2563eb"
  },
  {
    type: ORDER_TYPE.LOAN_OUT,
    badge: "债权单",
    tagType: "success" as const,
    label: "待收回本金",
    scenarioHint: ORDER_TYPE_META[ORDER_TYPE.LOAN_OUT].scenarioHint,
    amount: formatOrderAmountText(props.summary?.receivableAmount, {
      emptyText: "0.00"
    }),
    countText: `${props.summary?.receivableCount ?? 0} 单`,
    overdueAmount: formatOrderAmountText(
      props.summary?.overdueReceivableAmount,
      { emptyText: "0.00" }
    ),
    accent: incomeColor.value
  },
  {
    type: ORDER_TYPE.LOAN_IN,
    badge: "债务单",
    tagType: "warning" as const,
    label: "待归还本金",
    scenarioHint: ORDER_TYPE_META[ORDER_TYPE.LOAN_IN].scenarioHint,
    amount: formatOrderAmountText(props.summary?.payableAmount, {
      emptyText: "0.00"
    }),
    countText: `${props.summary?.payableCount ?? 0} 单`,
    overdueAmount: formatOrderAmountText(props.summary?.overduePayableAmount, {
      emptyText: "0.00"
    }),
    accent: expenseColor.value
  }
]);
</script>

<style scoped lang="scss">
.order-summary-wrapper {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.order-summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.order-summary-card {
  --order-summary-accent: #2563eb;

  cursor: pointer;
  border: 1px solid var(--el-border-color-lighter);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;

  &:hover,
  &.is-active {
    border-color: var(--order-summary-accent);
  }

  :deep(.el-card__body) {
    padding: 16px;
  }

  .summary-header {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    min-width: 0;
  }

  .summary-title {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
    white-space: nowrap;
  }

  .summary-count {
    flex-shrink: 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  .summary-amount {
    display: flex;
    gap: 6px;
    align-items: baseline;
    margin-top: 10px;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 26px;
    font-weight: 700;
    color: var(--order-summary-accent);
    white-space: nowrap;
  }

  .summary-currency {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-secondary);
  }

  .summary-hint {
    margin-top: 6px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-regular);
  }

  .summary-sub {
    margin-top: 4px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

.review-summary-tip {
  padding: 8px 12px;
  font-size: 13px;
  color: var(--el-color-warning-dark-2);
  background: var(--el-color-warning-light-9);
  border: 1px solid var(--el-color-warning-light-7);
  border-radius: 6px;
}

@media (width <= 768px) {
  .order-summary-grid {
    grid-template-columns: 1fr;
  }
}
</style>
