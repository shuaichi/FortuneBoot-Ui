<template>
  <el-drawer
    v-model="visible"
    title="账单详情与关联退款"
    size="540px"
    destroy-on-close
    append-to-body
  >
    <div v-if="activeBill" class="flex flex-col gap-4">
      <!-- 顶部主信息卡片 -->
      <div
        class="rounded-lg border border-[var(--el-border-color-lighter)] bg-[var(--el-fill-color-light)] p-4"
      >
        <div class="flex items-start justify-between gap-3 mb-2">
          <div class="min-w-0">
            <div class="flex items-center flex-wrap gap-1.5 mb-1">
              <el-tag size="small" :type="billTypeTagType" effect="plain">
                {{ billTypeLabel }}
              </el-tag>
              <el-tag
                v-if="
                  activeBill.billType === 1 &&
                  refundMetrics.status !== 'NONE'
                "
                size="small"
                :type="REFUND_STATUS_META[refundMetrics.status].tagType"
              >
                {{ REFUND_STATUS_META[refundMetrics.status].label }}
              </el-tag>
              <el-tag
                size="small"
                :type="activeBill.confirm ? 'success' : 'info'"
                effect="plain"
              >
                {{ activeBill.confirm ? "已确认" : "未确认" }}
              </el-tag>
              <el-tag
                size="small"
                :type="activeBill.include ? 'primary' : 'info'"
                effect="plain"
              >
                {{ activeBill.include ? "计入统计" : "不计统计" }}
              </el-tag>
            </div>
            <h4
              class="text-base font-bold text-[var(--el-text-color-primary)] break-words"
            >
              {{ activeBill.title || `#${activeBill.billId}` }}
            </h4>
          </div>
          <div
            class="font-mono text-lg font-bold shrink-0"
            :style="{ color: directionColor }"
          >
            {{
              formatMoneyByCurrency(
                Number(activeBill.amount ?? 0),
                activeCurrency
              )
            }}
          </div>
        </div>

        <!-- 抽屉内快捷操作栏（严守 flex gap-2 + 子按钮 !ml-0） -->
        <div v-if="canActor" class="flex items-center flex-wrap gap-2 mt-3">
          <el-button
            v-if="canInitiateRefund(activeBill)"
            type="warning"
            size="small"
            plain
            class="!ml-0"
            @click="emit('initiate-refund', activeBill)"
          >
            退款
          </el-button>
          <el-button
            v-if="canEditActiveBill"
            type="primary"
            size="small"
            plain
            class="!ml-0"
            @click="emit('edit-bill', activeBill)"
          >
            编辑账单
          </el-button>
        </div>
      </div>

      <!-- 基础属性描述 -->
      <el-descriptions :column="1" border size="small">
        <el-descriptions-item label="交易时间">
          {{ formatTime(activeBill.tradeTime) }}
        </el-descriptions-item>
        <el-descriptions-item label="账户">
          {{
            activeBill.billType === 3 && activeBill.toAccountName
              ? `${activeBill.accountName || "-"} → ${activeBill.toAccountName}`
              : activeBill.accountName || "-"
          }}
        </el-descriptions-item>
        <el-descriptions-item label="分类明细">
          <template v-if="activeBill.categoryAmountPair?.length">
            <div class="flex flex-wrap gap-1.5">
              <el-tag
                v-for="(pair, idx) in activeBill.categoryAmountPair"
                :key="idx"
                size="small"
                type="info"
                effect="plain"
              >
                {{ pair.categoryName }}：{{
                  formatMoneyByCurrency(pair.amount, activeCurrency)
                }}
              </el-tag>
            </div>
          </template>
          <span v-else>-</span>
        </el-descriptions-item>
        <el-descriptions-item label="标签">
          {{
            activeBill.tagList?.length
              ? activeBill.tagList.map(t => t.tagName).join("、")
              : "-"
          }}
        </el-descriptions-item>
        <el-descriptions-item label="交易对象">
          {{ activeBill.payeeName && activeBill.payeeName !== "-" ? activeBill.payeeName : "-" }}
        </el-descriptions-item>
        <el-descriptions-item label="成员">
          {{
            activeBill.memberList?.length
              ? activeBill.memberList.map(m => m.memberName).join("、")
              : "-"
          }}
        </el-descriptions-item>
        <el-descriptions-item label="备注">
          {{ activeBill.remark || "-" }}
        </el-descriptions-item>
      </el-descriptions>

      <!-- 场景 A：当前为退款单（billType=13），展示关联原支出单并支持一键互跳 -->
      <div
        v-if="
          activeBill.billType === BILL_TYPE_REFUND &&
          activeBill.refundOfBillId != null
        "
        class="rounded-lg border border-[var(--el-border-color-lighter)] p-3.5"
      >
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-xs text-[var(--el-text-color-secondary)] mb-1">
              关联原支出账单（红字冲销源单）
            </div>
            <div class="font-medium text-sm truncate">
              {{
                activeBill.refundOfBillTitle ||
                `原支出单 #${activeBill.refundOfBillId}`
              }}
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <el-button
              type="primary"
              size="small"
              link
              class="!ml-0"
              :loading="jumpingOrigin"
              @click="handleJumpToOriginBill"
            >
              查看原支出单 →
            </el-button>
          </div>
        </div>
      </div>

      <!-- 场景 B：当前为普通支出单（billType=1），展示退款进度与关联退款单列表并支持点击互跳 -->
      <div
        v-if="activeBill.billType === 1 && !activeBill.orderId && !activeBill.depositId"
        class="rounded-lg border border-[var(--el-border-color-lighter)] p-3.5"
      >
        <div class="flex items-center justify-between gap-2 mb-3">
          <span class="font-semibold text-sm">关联退款记录</span>
          <span class="text-xs text-[var(--el-text-color-secondary)]">
            已退
            {{
              formatMoneyByCurrency(
                refundMetrics.refundedAmount,
                activeCurrency
              )
            }}
            / 剩余可退
            {{
              formatMoneyByCurrency(
                refundMetrics.remainingAmount,
                activeCurrency
              )
            }}
          </span>
        </div>

        <div v-if="loadingRefunds" class="py-3">
          <el-skeleton :rows="2" animated />
        </div>
        <div
          v-else-if="linkedRefundList.length === 0"
          class="text-xs text-[var(--el-text-color-secondary)] py-3 text-center"
        >
          暂无关联退款记录
        </div>
        <div v-else class="flex flex-col gap-2">
          <div
            v-for="item in linkedRefundList"
            :key="item.billId"
            class="flex items-center justify-between gap-3 rounded border border-[var(--el-border-color-extra-light)] bg-[var(--el-fill-color-blank)] px-3 py-2.5 hover:border-[var(--el-color-primary-light-5)] transition-colors"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <el-tag size="small" type="success" effect="plain">退款</el-tag>
                <span class="text-sm font-medium truncate" :title="item.title">
                  {{ item.title || `#${item.billId}` }}
                </span>
              </div>
              <div class="text-xs text-[var(--el-text-color-secondary)] mt-0.5">
                {{ formatTime(item.tradeTime) }} · 退入
                {{ item.accountName || "-" }}
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span
                class="font-mono text-sm font-semibold"
                style="color: var(--fortune-income-color)"
              >
                +{{
                  formatMoneyByCurrency(
                    Number(item.amount ?? 0),
                    item.currencyCode || activeCurrency
                  )
                }}
              </span>
              <el-button
                type="primary"
                link
                size="small"
                class="!ml-0"
                @click="handleSelectLinkedBill(item)"
              >
                查看 →
              </el-button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import dayjs from "dayjs";
import {
  type BillVo,
  getBillPage,
  getBillRefundsApi
} from "@/api/fortune/bill";
import { formatMoneyByCurrency } from "@/utils/currency";
import { getDepositBillPermissions } from "@/utils/depositContract";
import { message } from "@/utils/message";
import {
  BILL_TYPE_LABELS,
  BILL_TYPE_REFUND,
  getCashDirection
} from "@/views/fortune/finance-order/utils/order-contract";
import {
  canInitiateRefund,
  REFUND_STATUS_META,
  resolveRefundMetrics
} from "../utils/refund-contract";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    bill: BillVo | null;
    canActor?: boolean;
    defaultCurrency?: string;
  }>(),
  {
    canActor: false,
    defaultCurrency: "CNY"
  }
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  "initiate-refund": [bill: BillVo];
  "edit-bill": [bill: BillVo];
}>();

const visible = computed({
  get: () => props.modelValue,
  set: val => emit("update:modelValue", val)
});

const activeBill = ref<BillVo | null>(null);
const linkedRefundList = ref<BillVo[]>([]);
const loadingRefunds = ref(false);
const jumpingOrigin = ref(false);

const activeCurrency = computed(
  () => activeBill.value?.currencyCode || props.defaultCurrency || "CNY"
);

const billTypeLabel = computed(() => {
  const bt = activeBill.value?.billType;
  return (bt != null && BILL_TYPE_LABELS[bt]) || `未知(${bt ?? "-"})`;
});

const billTypeTagType = computed(() => {
  const bt = activeBill.value?.billType;
  if (bt === BILL_TYPE_REFUND || bt === 2) return "success";
  if (bt === 1) return "danger";
  return "info";
});

const directionColor = computed(() => {
  const dir = getCashDirection(
    activeBill.value?.billType,
    activeBill.value?.orderComponent
  );
  if (dir === 1) return "var(--fortune-income-color)";
  if (dir === -1) return "var(--fortune-expense-color)";
  return "var(--el-text-color-primary)";
});

const refundMetrics = computed(() => resolveRefundMetrics(activeBill.value));

const canEditActiveBill = computed(() => {
  const row = activeBill.value;
  if (!row || row.billType === 4) return false;
  const perm = getDepositBillPermissions(row.depositBillRole, row.depositId);
  return perm.allowEdit;
});

function formatTime(raw?: string) {
  if (!raw) return "-";
  const d = dayjs(raw);
  return d.isValid() ? d.format("YYYY-MM-DD HH:mm:ss") : raw;
}

async function loadLinkedRefunds(bill: BillVo | null) {
  linkedRefundList.value = [];
  if (
    !bill ||
    bill.billType !== 1 ||
    !bill.bookId ||
    !bill.billId ||
    bill.orderId != null ||
    bill.depositId != null
  ) {
    return;
  }
  loadingRefunds.value = true;
  try {
    const res = await getBillRefundsApi(bill.bookId, bill.billId);
    linkedRefundList.value = res.data ?? [];
  } catch {
    linkedRefundList.value = [];
  } finally {
    loadingRefunds.value = false;
  }
}

async function refreshActiveBillFromServer() {
  const cur = activeBill.value;
  if (!cur?.bookId || !cur?.billId) return;
  try {
    const pageRes = await getBillPage({
      bookId: cur.bookId,
      billIds: [cur.billId],
      pageNum: 1,
      pageSize: 1
    });
    const fresh = pageRes.data?.rows?.[0];
    if (fresh) {
      activeBill.value = fresh;
    }
  } catch {
    // 保持当前快照
  }
  await loadLinkedRefunds(activeBill.value);
}

function handleSelectLinkedBill(target: BillVo) {
  activeBill.value = target;
  loadLinkedRefunds(target);
}

async function handleJumpToOriginBill() {
  const cur = activeBill.value;
  if (!cur?.bookId || !cur?.refundOfBillId) return;
  jumpingOrigin.value = true;
  try {
    const res = await getBillPage({
      bookId: cur.bookId,
      billIds: [cur.refundOfBillId],
      pageNum: 1,
      pageSize: 1
    });
    const origin = res.data?.rows?.[0];
    if (!origin) {
      message("原支出账单不存在或已移入回收站", { type: "warning" });
      return;
    }
    activeBill.value = origin;
    await loadLinkedRefunds(origin);
  } catch (err: unknown) {
    if (err instanceof Error && err.message) {
      message(err.message, { type: "error" });
    }
  } finally {
    jumpingOrigin.value = false;
  }
}

watch(
  () => [props.modelValue, props.bill] as const,
  ([isOpen, nextBill]) => {
    if (isOpen && nextBill) {
      activeBill.value = nextBill;
      loadLinkedRefunds(nextBill);
    }
  },
  { immediate: true }
);

defineExpose({
  activeBill,
  linkedRefundList,
  handleJumpToOriginBill,
  handleSelectLinkedBill,
  refreshActiveBillFromServer
});
</script>
