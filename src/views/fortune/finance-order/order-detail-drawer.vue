<template>
  <el-drawer
    v-model="visible"
    class="finance-order-drawer"
    size="760px"
    append-to-body
    destroy-on-close
  >
    <template #header>
      <div class="drawer-header">
        <div class="drawer-title">
          <span>{{
            detail?.counterpartyName || detail?.title || "单据详情"
          }}</span>
          <span class="drawer-subtitle">{{ detail?.title }}</span>
        </div>
        <div class="drawer-tags">
          <el-tag size="small" :type="typeMeta?.tagType || 'primary'">
            {{ displayTypeLabel }}
          </el-tag>
          <el-tag size="small" type="info">{{ displayStatusLabel }}</el-tag>
          <el-tag v-if="isReviewRequired" size="small" type="warning">
            待核对
          </el-tag>
          <el-tag
            v-else-if="settlementStateText"
            size="small"
            :type="
              detail?.settlementState === 'SETTLED' ? 'success' : 'primary'
            "
            effect="plain"
          >
            {{ settlementStateText }}
          </el-tag>
          <el-tag v-if="detail?.overdue" size="small" type="danger">
            已逾期
          </el-tag>
        </div>
      </div>
    </template>

    <div v-loading="loading" class="detail-body">
      <!-- 顶部核对引导条与页内一键确认核对闭环（严禁裸露英文枚举码） -->
      <div v-if="isReviewRequired" class="review-guide-banner">
        <div class="review-guide-main">
          <div class="review-guide-title">
            该单据存在待核对的关联流水或历史迁移账目
          </div>
          <div class="review-guide-desc">
            {{ reviewGuidanceText }}
          </div>
          <div
            v-if="reviewIssueLabels.length > 0"
            class="flex flex-wrap items-center gap-1.5 mt-1.5"
          >
            <el-tag
              v-for="issue in reviewIssueLabels"
              :key="issue"
              size="small"
              type="warning"
              effect="plain"
            >
              {{ issue }}
            </el-tag>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <el-button
            size="small"
            class="!ml-0"
            @click="activeTab = 'reconciliation'"
          >
            查看核对详情
          </el-button>
          <el-button
            type="warning"
            size="small"
            class="!ml-0"
            :loading="reconcileConfirmLoading"
            @click="handleQuickConfirmReconciliation"
          >
            一键确认核对
          </el-button>
        </div>
      </div>

      <el-alert
        v-else-if="isReadOnly"
        :title="nonReviewReadOnlyText"
        type="info"
        show-icon
        :closable="false"
      />

      <!-- 永远展示真实金额：按单据类型定制 4 张核心大白话 KPI 卡 -->
      <div class="kpi-grid">
        <div
          v-for="card in coreKpiCards"
          :key="card.key"
          class="kpi-card"
          :class="{ 'is-primary': card.primary }"
        >
          <div class="kpi-label">{{ card.label }}</div>
          <div class="kpi-value">
            <span v-if="card.primary" class="kpi-currency">{{
              detail?.currencyCode || "CNY"
            }}</span>
            <strong>{{ card.value }}</strong>
          </div>
          <div v-if="card.subText" class="kpi-sub">{{ card.subText }}</div>
        </div>
      </div>

      <!-- 可视化结清进度条 -->
      <div class="settlement-progress-box">
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <span class="progress-title">{{
            typeMeta?.progressLabel || "结清进度"
          }}</span>
          <span class="progress-meta">
            已结清 {{ settlementPercent }}%（含差额冲销
            {{ formatRealAmount(resolvedMetrics.adjustedAmount) }}）
          </span>
        </div>
        <div class="progress-track">
          <div
            class="progress-fill"
            :style="{ width: `${settlementPercent}%` }"
          />
        </div>
      </div>

      <!-- 核心元信息条 + 可折叠次要财务明细 -->
      <div
        class="meta-summary-bar flex flex-wrap items-center justify-between gap-2"
      >
        <div
          class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--el-text-color-regular)]"
        >
          <span
            >交易对象：<strong>{{
              detail?.counterpartyName || "-"
            }}</strong></span
          >
          <span
            >币种：<strong>{{ detail?.currencyCode || "CNY" }}</strong></span
          >
          <span
            >到期日：<strong>{{ detail?.dueDate || "未设置" }}</strong></span
          >
          <span
            >待确认流水：<strong
              >{{ detail?.pendingEntryCount ?? 0 }} 笔</strong
            ></span
          >
        </div>
        <el-button
          link
          type="primary"
          size="small"
          class="!ml-0"
          @click="showMoreDetails = !showMoreDetails"
        >
          {{ showMoreDetails ? "收起财务明细" : "展开财务明细" }}
        </el-button>
      </div>

      <div v-show="showMoreDetails" class="secondary-details-panel">
        <div class="accessory-grid">
          <div>
            <span>利息收入</span>
            <strong>{{
              formatRealAmount(resolvedMetrics.interestIncome)
            }}</strong>
          </div>
          <div>
            <span>利息支出</span>
            <strong>{{
              formatRealAmount(resolvedMetrics.interestExpense)
            }}</strong>
          </div>
          <div>
            <span>手续费</span>
            <strong>{{ formatRealAmount(resolvedMetrics.feeAmount) }}</strong>
          </div>
          <div>
            <span>差额冲销</span>
            <strong>{{
              formatRealAmount(resolvedMetrics.adjustedAmount)
            }}</strong>
          </div>
        </div>

        <el-descriptions
          :column="2"
          border
          size="small"
          class="detail-desc mt-3"
        >
          <el-descriptions-item label="单据净损益">
            {{ formatRealAmount(resolvedMetrics.netCostOrIncome) }}
          </el-descriptions-item>
          <el-descriptions-item label="核对状态">
            {{ isReviewRequired ? "待核对" : "已核对" }}
          </el-descriptions-item>
          <el-descriptions-item label="创建时间">
            {{ detail?.submitTime || "-" }}
          </el-descriptions-item>
          <el-descriptions-item label="归档时间">
            {{ detail?.closeTime || "-" }}
          </el-descriptions-item>
          <el-descriptions-item label="备注说明" :span="2">
            {{ detail?.remark || "-" }}
          </el-descriptions-item>
        </el-descriptions>
      </div>

      <!-- 详情页顶栏双向快捷记账按钮与更多操作（Tailwind CSS v4 flex gap-2 + !ml-0） -->
      <div class="detail-actions flex flex-wrap items-center gap-2">
        <el-button
          v-for="quickBtn in quickEntryButtons"
          :key="quickBtn.action"
          :type="quickBtn.isPrimary ? 'primary' : 'default'"
          class="!ml-0"
          @click="openEntryForm(quickBtn.action)"
        >
          {{ quickBtn.label }}
        </el-button>

        <el-dropdown
          v-if="hasMoreActions"
          trigger="click"
          @command="handleMoreCommand"
        >
          <el-button class="!ml-0">更多操作</el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item
                v-for="action in dropdownEntryActions"
                :key="action"
                :command="`entry:${action}`"
              >
                {{ entryActionLabel(action) }}
              </el-dropdown-item>
              <el-dropdown-item v-if="canEditMetadata" command="metadata">
                编辑单据信息
              </el-dropdown-item>
              <el-dropdown-item v-if="canAdjust" command="adjustment">
                {{ typeMeta?.writeOffText || "差额冲销" }}
              </el-dropdown-item>
              <el-dropdown-item v-if="canArchive" command="close">
                归档结单
              </el-dropdown-item>
              <el-dropdown-item v-if="canReopen" command="reopen">
                重开单据
              </el-dropdown-item>
              <el-dropdown-item v-if="canDelete" command="remove">
                删除空单据
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>

      <el-tabs v-model="activeTab" class="detail-tabs">
        <el-tab-pane label="关联流水" name="entries">
          <div class="entry-toolbar flex items-center justify-between gap-2">
            <span class="text-xs text-[var(--el-text-color-secondary)]">
              展示与当前{{ displayTypeLabel }}关联的全部资金与冲销明细
            </span>
            <el-radio-group v-model="entryStatus" size="small">
              <el-radio-button value="ACTIVE" label="ACTIVE"
                >有效流水</el-radio-button
              >
              <el-radio-button value="VOIDED" label="VOIDED"
                >已作废</el-radio-button
              >
              <el-radio-button value="ALL" label="ALL">全部</el-radio-button>
            </el-radio-group>
          </div>
          <order-bill
            :book-id="bookId"
            :order-id="orderId"
            :order-type="detail?.type"
            :expected-version="detail?.version"
            :entry-status="entryStatus"
            @entry-click="entry => emits('open-bill', entry)"
            @edit="entry => emits('edit-entry', entry)"
            @mutated="handleChildMutated"
          />
        </el-tab-pane>
        <el-tab-pane label="核对与进度" name="reconciliation">
          <order-reconciliation
            :book-id="bookId"
            :focus-order-id="orderId"
            :order-detail="detail"
            :settlement-percent="settlementPercent"
            @mutated="handleChildMutated"
          />
        </el-tab-pane>
        <el-tab-pane label="变更记录" name="audit">
          <order-audit :book-id="bookId" :order-id="orderId" />
        </el-tab-pane>
      </el-tabs>
    </div>

    <bill-form
      v-if="entryFormVisible && entryAction"
      v-model="entryFormVisible"
      type="add"
      :group-id="groupId"
      :book-id="Number(bookId)"
      v-bind="entryFormContext(entryAction)"
      @success="handleEntrySuccess"
    />

    <order-adjustment-dialog
      v-if="adjustmentVisible && detail"
      v-model="adjustmentVisible"
      :order="detailWithResolvedPending"
      :group-id="groupId"
      @success="handleEntrySuccess"
    />

    <order-form
      v-if="metadataFormVisible && detail"
      v-model="metadataFormVisible"
      mode="edit"
      :row="detail"
      :group-id="groupId"
      :book-id="bookId"
      :has-entry-history="entryHistoryTotal > 0"
      @success="handleMetadataSuccess"
    />
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ElMessageBox } from "element-plus";
import BillForm from "@/views/fortune/bill/bill-form.vue";
import {
  confirmFinanceOrderReconciliationV2,
  getFinanceOrderDetailV2,
  getFinanceOrderEntriesV2,
  getFinanceOrderReconciliationV2,
  orderEntryActionV2,
  transitionFinanceOrderV2,
  type FinanceOrderDetailVo,
  type FinanceOrderEntryVo,
  type FinanceOrderMutationVo,
  type FinanceOrderReconciliationVo,
  type OrderIdLike
} from "@/api/fortune/finance-order-v2";
import { message } from "@/utils/message";
import OrderAdjustmentDialog from "./order-adjustment-dialog.vue";
import OrderAudit from "./order-audit.vue";
import OrderBill from "./order-bill.vue";
import OrderForm from "./order-form.vue";
import OrderReconciliation from "./order-reconciliation.vue";
import {
  ENTRY_ACTION_META,
  ORDER_STATUS_LABELS,
  ORDER_TYPE,
  ORDER_TYPE_META,
  QUICK_ENTRY_ACTIONS_BY_TYPE,
  RECONCILIATION_STATUS,
  SETTLEMENT_STATE,
  SETTLEMENT_STATE_LABELS,
  sanitizeRawEnumLeak,
  translateOrderTypeLabel,
  translateReadOnlyReason,
  translateReconciliationIssue,
  type EntryAction
} from "./utils/order-contract";
import {
  computeNonNegativePending,
  computeSettlementPercent,
  formatOrderAmountText,
  isMoneyGreaterThan,
  sumMoneyList,
  toMoneyFixed2
} from "./utils/order-money";

const props = defineProps<{
  modelValue: boolean;
  bookId: OrderIdLike;
  orderId: OrderIdLike;
  groupId: number;
}>();

const emits = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (
    e: "mutated",
    payload: { bookId: OrderIdLike; orderId: OrderIdLike; billId?: OrderIdLike }
  ): void;
  (e: "open-bill", entry: FinanceOrderEntryVo): void;
  (e: "edit-entry", entry: FinanceOrderEntryVo): void;
}>();

const visible = computed({
  get: () => props.modelValue,
  set: v => emits("update:modelValue", v)
});

const loading = ref(false);
const reconcileConfirmLoading = ref(false);
const detail = ref<FinanceOrderDetailVo | null>(null);
const matchedReconciliation = ref<FinanceOrderReconciliationVo | null>(null);
const entryHistoryTotal = ref(0);
const showMoreDetails = ref(false);
const activeTab = ref<"entries" | "reconciliation" | "audit">("entries");
const entryStatus = ref<"ACTIVE" | "VOIDED" | "ALL">("ACTIVE");
const entryFormVisible = ref(false);
const entryAction = ref<EntryAction | null>(null);
const adjustmentVisible = ref(false);
const metadataFormVisible = ref(false);
const lifecycleLoading = ref(false);

const typeMeta = computed(() =>
  detail.value ? ORDER_TYPE_META[detail.value.type] : null
);

const displayTypeLabel = computed(() =>
  translateOrderTypeLabel(detail.value?.type, detail.value?.typeDesc)
);

const displayStatusLabel = computed(() => {
  const status = detail.value?.status;
  if (status != null && ORDER_STATUS_LABELS[status]) {
    return ORDER_STATUS_LABELS[status];
  }
  return sanitizeRawEnumLeak(detail.value?.statusDesc, "进行中");
});

const isReviewRequired = computed(() => {
  if (!detail.value) return false;
  return (
    detail.value.reconciliationStatus ===
      RECONCILIATION_STATUS.REVIEW_REQUIRED ||
    detail.value.settlementState === SETTLEMENT_STATE.REVIEW_REQUIRED ||
    detail.value.readOnlyReason === RECONCILIATION_STATUS.REVIEW_REQUIRED
  );
});

const isReadOnly = computed(() => {
  if (!detail.value) return true;
  return detail.value.readOnlyReason != null || isReviewRequired.value;
});

const reviewIssueLabels = computed(() => {
  const codes = matchedReconciliation.value?.issueCodes ?? [];
  return codes.map(code => translateReconciliationIssue(code));
});

const reviewGuidanceText = computed(() => {
  const note =
    detail.value?.reconciliationNote || matchedReconciliation.value?.note;
  return translateReadOnlyReason(detail.value?.readOnlyReason, note);
});

const nonReviewReadOnlyText = computed(() =>
  translateReadOnlyReason(
    detail.value?.readOnlyReason,
    detail.value?.reconciliationNote
  )
);

const settlementStateText = computed(() => {
  const state = detail.value?.settlementState;
  if (!state) return null;
  return SETTLEMENT_STATE_LABELS[state] ?? sanitizeRawEnumLeak(state, "进行中");
});

/**
 * 【工程约束 / 防误报】无论单据是否处于 REVIEW_REQUIRED 待核对状态，
 * 所有金额指标始终解析为真实十进制金额（优先取 detail 字段 -> 核对候选值 -> 单据实体原流入/流出额 -> "0.00"），
 * 严禁将任何金额卡片替换成“待核对”文字遮挡用户核账！
 */
const resolvedMetrics = computed(() => {
  const d = detail.value;
  const rec = matchedReconciliation.value;
  const isLoanIn = d?.type === ORDER_TYPE.LOAN_IN;

  const rawOrigIssued = isLoanIn
    ? (d?.inAmount ?? rec?.originalInAmount)
    : (d?.outAmount ?? rec?.originalOutAmount);
  const rawOrigSettled = isLoanIn
    ? (d?.outAmount ?? rec?.originalOutAmount)
    : (d?.inAmount ?? rec?.originalInAmount);

  const issuedAmount =
    toMoneyFixed2(d?.issuedAmount) ??
    toMoneyFixed2(rec?.candidateIssuedAmount) ??
    toMoneyFixed2(rawOrigIssued) ??
    "0.00";

  const settledAmount =
    toMoneyFixed2(d?.settledAmount) ??
    toMoneyFixed2(rec?.candidateSettledAmount) ??
    toMoneyFixed2(rawOrigSettled) ??
    "0.00";

  const adjustedAmount = toMoneyFixed2(d?.adjustedAmount) ?? "0.00";

  const pendingAmount =
    toMoneyFixed2(d?.pendingAmount) ??
    toMoneyFixed2(rec?.candidatePendingAmount) ??
    computeNonNegativePending(issuedAmount, settledAmount, adjustedAmount);

  const interestIncome = toMoneyFixed2(d?.interestIncome) ?? "0.00";
  const interestExpense = toMoneyFixed2(d?.interestExpense) ?? "0.00";
  const feeAmount = toMoneyFixed2(d?.feeAmount) ?? "0.00";
  const netCostOrIncome = toMoneyFixed2(d?.netCostOrIncome) ?? "0.00";
  const loanInCostTotal = sumMoneyList([interestExpense, feeAmount]) ?? "0.00";

  return {
    issuedAmount,
    settledAmount,
    adjustedAmount,
    pendingAmount,
    interestIncome,
    interestExpense,
    feeAmount,
    netCostOrIncome,
    loanInCostTotal
  };
});

const settlementPercent = computed(() =>
  computeSettlementPercent({
    issuedAmount: resolvedMetrics.value.issuedAmount,
    settledAmount: resolvedMetrics.value.settledAmount,
    adjustedAmount: resolvedMetrics.value.adjustedAmount
  })
);

function formatRealAmount(value: string | null | undefined) {
  return formatOrderAmountText(value, { emptyText: "0.00" });
}

const coreKpiCards = computed(() => {
  const m = resolvedMetrics.value;
  const orderType = detail.value?.type ?? ORDER_TYPE.LOAN_OUT;

  if (orderType === ORDER_TYPE.EXPENSE_CLAIM) {
    return [
      {
        key: "pending",
        primary: true,
        label: "待报销金额",
        value: formatRealAmount(m.pendingAmount),
        subText: "尚未报销回款的垫付差额"
      },
      {
        key: "issued",
        primary: false,
        label: "累计垫付",
        value: formatRealAmount(m.issuedAmount),
        subText: "已记账垫付支出总额"
      },
      {
        key: "settled",
        primary: false,
        label: "已报销回款",
        value: formatRealAmount(m.settledAmount),
        subText: "已收到的报销回款总额"
      },
      {
        key: "extra",
        primary: false,
        label: "报销差额/损益",
        value: formatRealAmount(m.netCostOrIncome),
        subText: `手续费 ${formatRealAmount(m.feeAmount)}`
      }
    ];
  }

  if (orderType === ORDER_TYPE.LOAN_IN) {
    return [
      {
        key: "pending",
        primary: true,
        label: "待归还本金",
        value: formatRealAmount(m.pendingAmount),
        subText: "当前仍欠对方的本金余额"
      },
      {
        key: "issued",
        primary: false,
        label: "累计借入",
        value: formatRealAmount(m.issuedAmount),
        subText: "已记账借入本金总额"
      },
      {
        key: "settled",
        primary: false,
        label: "已归还本金",
        value: formatRealAmount(m.settledAmount),
        subText: "已向对方偿还的本金"
      },
      {
        key: "extra",
        primary: false,
        label: "利息与手续费支出",
        value: formatRealAmount(m.loanInCostTotal),
        subText: `利息 ${formatRealAmount(m.interestExpense)} · 手续费 ${formatRealAmount(m.feeAmount)}`
      }
    ];
  }

  return [
    {
      key: "pending",
      primary: true,
      label: "待收回本金",
      value: formatRealAmount(m.pendingAmount),
      subText: "当前对方仍欠我的本金余额"
    },
    {
      key: "issued",
      primary: false,
      label: "累计借出",
      value: formatRealAmount(m.issuedAmount),
      subText: "已记账借出本金总额"
    },
    {
      key: "settled",
      primary: false,
      label: "已收回本金",
      value: formatRealAmount(m.settledAmount),
      subText: "对方已归还的本金总额"
    },
    {
      key: "extra",
      primary: false,
      label: "利息与净收益",
      value: formatRealAmount(m.interestIncome),
      subText: `净收益 ${formatRealAmount(m.netCostOrIncome)}`
    }
  ];
});

const detailWithResolvedPending = computed<FinanceOrderDetailVo>(() => ({
  ...(detail.value as FinanceOrderDetailVo),
  pendingAmount: resolvedMetrics.value.pendingAmount
}));

const hasPositivePending = computed(() =>
  isMoneyGreaterThan(resolvedMetrics.value.pendingAmount, "0")
);

function isAllowed(action: EntryAction) {
  return (detail.value?.allowedEntryActions ?? []).includes(action);
}

const primaryEntryAction = computed<EntryAction | null>(() => {
  if (isReadOnly.value || !detail.value) return null;
  const settle = typeMeta.value?.settleAction;
  if (settle && hasPositivePending.value && isAllowed(settle)) return settle;
  return null;
});

const visibleEntryActions = computed<EntryAction[]>(() => {
  if (isReadOnly.value || !detail.value) return [];
  return (detail.value.allowedEntryActions ?? []).filter(action => {
    if (action === typeMeta.value?.settleAction && !hasPositivePending.value) {
      return false;
    }
    return true;
  });
});

/** 详情顶栏双向快捷记账主按钮（报销单：+记垫付支出 & +记报销回款；债权单：+记借出本金 & +记收回本金；债务单：+记借入本金 & +记归还本金） */
const quickEntryButtons = computed(() => {
  if (isReadOnly.value || !detail.value) return [];
  const quick = QUICK_ENTRY_ACTIONS_BY_TYPE[detail.value.type];
  if (!quick) return [];
  const buttons: Array<{
    action: EntryAction;
    label: string;
    isPrimary: boolean;
  }> = [];
  if (visibleEntryActions.value.includes(quick.settle.action)) {
    buttons.push({
      action: quick.settle.action,
      label: quick.settle.label,
      isPrimary: true
    });
  }
  if (visibleEntryActions.value.includes(quick.issue.action)) {
    buttons.push({
      action: quick.issue.action,
      label: quick.issue.label,
      isPrimary: buttons.length === 0
    });
  }
  return buttons;
});

const dropdownEntryActions = computed(() => {
  const quickSet = new Set(quickEntryButtons.value.map(b => b.action));
  return visibleEntryActions.value.filter(action => !quickSet.has(action));
});

const secondaryEntryActions = computed(() =>
  visibleEntryActions.value.filter(
    action => action !== primaryEntryAction.value
  )
);

const canEditMetadata = computed(
  () => !!detail.value?.canEdit && !isReadOnly.value
);
const canAdjust = computed(
  () => !isReadOnly.value && isAllowed("WRITE_OFF") && hasPositivePending.value
);
const canArchive = computed(
  () => !!detail.value?.canClose && !isReadOnly.value
);
const canReopen = computed(
  () => !!detail.value?.canReopen && !isReadOnly.value
);
const canDelete = computed(
  () => !!detail.value?.canDelete && !isReadOnly.value
);
const hasMoreActions = computed(
  () =>
    dropdownEntryActions.value.length > 0 ||
    canEditMetadata.value ||
    canAdjust.value ||
    canArchive.value ||
    canReopen.value ||
    canDelete.value
);

function entryActionLabel(action: EntryAction) {
  return ENTRY_ACTION_META[action].label;
}

function entryFormContext(action: EntryAction) {
  const meta = ENTRY_ACTION_META[action];
  const isSettlement =
    action === typeMeta.value?.settleAction || action === "WRITE_OFF";
  return {
    contextBookId: props.bookId,
    contextOrderId: props.orderId,
    contextBillType: meta.billType,
    contextComponent: meta.component,
    contextTitle: entryActionLabel(action),
    contextAmount: isSettlement
      ? (detail.value?.pendingAmount ?? resolvedMetrics.value.pendingAmount)
      : null,
    expectedVersion: detail.value?.version ?? 0,
    lockOrderContext: true
  };
}

function createRequestId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function loadDetail() {
  if (!props.bookId || !props.orderId) return;
  const target = detail.value;
  loading.value = true;
  try {
    const [detailRes, history] = await Promise.all([
      getFinanceOrderDetailV2(props.bookId, props.orderId),
      getFinanceOrderEntriesV2(props.bookId, props.orderId, {
        pageNum: 1,
        pageSize: 1,
        entryStatus: "ALL"
      })
    ]);
    detail.value = detailRes;
    entryHistoryTotal.value = history.total ?? 0;

    if (
      detailRes?.reconciliationStatus ===
        RECONCILIATION_STATUS.REVIEW_REQUIRED ||
      detailRes?.settlementState === SETTLEMENT_STATE.REVIEW_REQUIRED
    ) {
      try {
        const recPage = await getFinanceOrderReconciliationV2(props.bookId, {
          pageNum: 1,
          pageSize: 50
        });
        matchedReconciliation.value =
          (recPage?.rows ?? []).find(
            item => String(item.orderId) === String(props.orderId)
          ) ?? null;
      } catch {
        matchedReconciliation.value = null;
      }
    } else {
      matchedReconciliation.value = null;
    }
  } catch (e) {
    message((e as Error)?.message || "单据详情查询失败", { type: "error" });
    if (target) detail.value = target;
  } finally {
    loading.value = false;
  }
}

/** 页内一键确认核对闭环 */
async function handleQuickConfirmReconciliation() {
  if (!detail.value || reconcileConfirmLoading.value) return;
  reconcileConfirmLoading.value = true;
  try {
    await confirmFinanceOrderReconciliationV2(props.bookId, props.orderId, {
      requestId: createRequestId(),
      expectedVersion: detail.value.version ?? 0
    });
    message("单据核对已确认，已恢复正常记账与统计", { type: "success" });
    emits("mutated", {
      bookId: props.bookId,
      orderId: props.orderId
    });
    await loadDetail();
  } catch (e) {
    message((e as Error)?.message || "确认核对失败", { type: "error" });
  } finally {
    reconcileConfirmLoading.value = false;
  }
}

function openEntryForm(action: EntryAction) {
  entryAction.value = action;
  entryFormVisible.value = true;
}

async function handleEntrySuccess(result: FinanceOrderMutationVo) {
  entryFormVisible.value = false;
  adjustmentVisible.value = false;
  emits("mutated", {
    bookId: props.bookId,
    orderId: props.orderId,
    billId: result.billId ?? undefined
  });
  await loadDetail();
}

function handleChildMutated(payload: {
  bookId: OrderIdLike;
  orderId: OrderIdLike;
  billId?: OrderIdLike;
}) {
  emits("mutated", payload);
  loadDetail();
}

async function handleMetadataSuccess() {
  metadataFormVisible.value = false;
  emits("mutated", {
    bookId: props.bookId,
    orderId: props.orderId
  });
  await loadDetail();
}

async function handleEntryAction(
  entry: FinanceOrderEntryVo,
  action: "confirm" | "unconfirm" | "void" | "restore"
) {
  if (isReadOnly.value) {
    message("当前单据只读，请先完成核对后再操作", { type: "warning" });
    return;
  }
  try {
    await orderEntryActionV2(
      props.bookId,
      props.orderId,
      entry.billId,
      action,
      {
        requestId: createRequestId(),
        expectedVersion: detail.value?.version ?? 0
      }
    );
    emits("mutated", {
      bookId: props.bookId,
      orderId: props.orderId,
      billId: entry.billId
    });
    await loadDetail();
  } catch (e) {
    message((e as Error)?.message || "流水操作失败", { type: "error" });
  }
}

async function handleLifecycle(action: "close" | "reopen" | "remove") {
  if (isReadOnly.value) {
    message("当前单据只读，请先完成核对后再操作", { type: "warning" });
    return;
  }
  if (lifecycleLoading.value) return;
  lifecycleLoading.value = true;
  try {
    await transitionFinanceOrderV2(props.bookId, props.orderId, action, {
      requestId: createRequestId(),
      expectedVersion: detail.value?.version ?? 0
    });
    emits("mutated", {
      bookId: props.bookId,
      orderId: props.orderId
    });
    if (action === "remove") {
      visible.value = false;
    } else {
      await loadDetail();
    }
  } catch (e) {
    message((e as Error)?.message || "单据状态操作失败", { type: "error" });
  } finally {
    lifecycleLoading.value = false;
  }
}

async function confirmLifecycle(action: "close" | "reopen" | "remove") {
  const text = {
    close: "归档后历史统计保持不变，单据和关联流水将转为只读归档态。",
    reopen: "重开将清空归档日期，允许继续补录或纠错，不会回滚既有资金余额。",
    remove: "仅允许删除没有任何流水历史的空单据，删除后不可恢复。"
  }[action];
  try {
    await ElMessageBox.confirm(text, "确认操作", { type: "warning" });
    await handleLifecycle(action);
  } catch {
    // 用户取消
  }
}

function handleMoreCommand(command: string | number | object) {
  const text = String(command);
  if (text.startsWith("entry:")) {
    openEntryForm(text.slice("entry:".length) as EntryAction);
    return;
  }
  if (text === "metadata") {
    metadataFormVisible.value = true;
    return;
  }
  if (text === "adjustment") {
    adjustmentVisible.value = true;
    return;
  }
  if (text === "close" || text === "reopen" || text === "remove") {
    confirmLifecycle(text);
  }
}

watch(
  () => [visible.value, props.bookId, props.orderId],
  ([nextVisible]) => {
    if (nextVisible) {
      activeTab.value = "entries";
      entryStatus.value = "ACTIVE";
      loadDetail();
    }
  },
  { immediate: true }
);

defineExpose({
  detail,
  resolvedMetrics,
  coreKpiCards,
  settlementPercent,
  isReviewRequired,
  isReadOnly,
  reviewGuidanceText,
  visibleEntryActions,
  secondaryEntryActions,
  quickEntryButtons,
  primaryEntryAction,
  canArchive,
  canReopen,
  entryFormContext,
  openEntryForm,
  handleQuickConfirmReconciliation,
  handleEntryAction,
  handleLifecycle,
  loadDetail
});
</script>

<style scoped lang="scss">
.finance-order-drawer {
  max-width: 92vw;

  @media (width <= 768px) {
    width: 100% !important;
    max-width: 100%;
  }
}

.drawer-header {
  min-width: 0;
}

.drawer-title {
  display: flex;
  flex-direction: column;
  min-width: 0;

  > span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 18px;
    font-weight: 600;
    white-space: nowrap;
  }

  .drawer-subtitle {
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
    color: var(--el-text-color-secondary);
    white-space: nowrap;
  }
}

.drawer-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.detail-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.review-guide-banner {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  background: var(--el-color-warning-light-9);
  border: 1px solid var(--el-color-warning-light-5);
  border-radius: 8px;

  .review-guide-main {
    flex: 1;
    min-width: 220px;
  }

  .review-guide-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--el-color-warning-dark-2);
  }

  .review-guide-desc {
    margin-top: 4px;
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--el-text-color-regular);
  }
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.kpi-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 14px;
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;

  &.is-primary {
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-7);

    .kpi-value strong {
      font-size: 22px;
      color: var(--el-color-primary);
    }
  }

  .kpi-label {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--el-text-color-secondary);
  }

  .kpi-value {
    display: flex;
    gap: 4px;
    align-items: baseline;
    margin-top: 6px;
    overflow: hidden;

    .kpi-currency {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    strong {
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 18px;
      font-weight: 700;
      color: var(--el-text-color-primary);
      white-space: nowrap;
    }
  }

  .kpi-sub {
    margin-top: 4px;
    font-size: 11.5px;
    color: var(--el-text-color-secondary);
  }
}

.settlement-progress-box {
  padding: 10px 14px;
  background: var(--el-fill-color-lighter);
  border-radius: 8px;

  .progress-title {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  .progress-meta {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  .progress-track {
    width: 100%;
    height: 8px;
    overflow: hidden;
    background: var(--el-border-color-lighter);
    border-radius: 999px;
  }

  .progress-fill {
    height: 100%;
    background: linear-gradient(
      90deg,
      var(--el-color-primary) 0%,
      var(--el-color-success) 100%
    );
    border-radius: 999px;
    transition: width 0.25s ease;
  }
}

.meta-summary-bar {
  padding: 8px 12px;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.accessory-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;

  > div {
    padding: 10px 12px;
    background: var(--el-fill-color-light);
    border-radius: 6px;

    span {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    strong {
      display: block;
      margin-top: 4px;
      font-size: 14px;
      text-align: right;
    }
  }
}

.entry-toolbar {
  margin-bottom: 10px;
}

@media (width <= 768px) {
  .kpi-grid,
  .accessory-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
