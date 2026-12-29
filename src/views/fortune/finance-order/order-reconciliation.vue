<template>
  <div class="order-reconciliation">
    <div v-if="orderDetail" class="progress-summary-card">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="font-semibold">当前单据核对与结清状态：</span>
          <el-tag
            size="small"
            :type="
              orderDetail.reconciliationStatus === 'REVIEW_REQUIRED'
                ? 'warning'
                : 'success'
            "
          >
            {{
              orderDetail.reconciliationStatus === "REVIEW_REQUIRED"
                ? "待核对"
                : "已核对"
            }}
          </el-tag>
        </div>
        <span class="text-xs text-[var(--el-text-color-secondary)]">
          当前结清完成度 {{ settlementPercent ?? 0 }}%
        </span>
      </div>
    </div>

    <div
      class="reconciliation-toolbar flex flex-wrap items-center justify-between gap-3"
    >
      <el-alert
        title="以下为当前账本待人工确认的历史迁移单据或孤立流水，确认核对后将自动纳入账本单据统计"
        type="warning"
        :closable="false"
        show-icon
      />
      <el-button size="small" class="!ml-0" @click="exportReport">
        导出核对清单
      </el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="rows"
      border
      size="small"
      show-overflow-tooltip
    >
      <el-table-column label="单据编号" prop="orderId" width="96">
        <template #default="{ row }">{{ row.orderId ?? "-" }}</template>
      </el-table-column>
      <el-table-column label="流水编号" prop="billId" width="96">
        <template #default="{ row }">{{ row.billId ?? "-" }}</template>
      </el-table-column>
      <el-table-column label="待核对事项" min-width="200">
        <template #default="{ row }">
          <div
            v-if="row.issueCodes && row.issueCodes.length > 0"
            class="flex flex-wrap items-center gap-1"
          >
            <el-tag
              v-for="code in row.issueCodes"
              :key="code"
              size="small"
              type="warning"
              effect="plain"
            >
              {{ formatIssueCode(code) }}
            </el-tag>
          </div>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="历史状态" width="96">
        <template #default="{ row }">
          {{ formatStatus(row.originalStatus) }}
        </template>
      </el-table-column>
      <el-table-column label="历史流出" width="110" align="right">
        <template #default="{ row }">
          {{ formatAmount(row.originalOutAmount) }}
        </template>
      </el-table-column>
      <el-table-column label="历史流入" width="110" align="right">
        <template #default="{ row }">
          {{ formatAmount(row.originalInAmount) }}
        </template>
      </el-table-column>
      <el-table-column label="测算待结清" width="115" align="right">
        <template #default="{ row }">
          {{ formatAmount(row.candidatePendingAmount) }}
        </template>
      </el-table-column>
      <el-table-column label="核对说明" min-width="210">
        <template #default="{ row }">
          {{ formatNote(row.note) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="120" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="canConfirm(row)"
            size="small"
            type="primary"
            class="!ml-0"
            :loading="confirming"
            @click.stop="handleConfirm(row)"
          >
            确认已核对
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination
      v-model:current-page="pagination.currentPage"
      v-model:page-size="pagination.pageSize"
      class="reconciliation-pagination"
      layout="total, sizes, prev, pager, next, jumper"
      :total="pagination.total"
      :page-sizes="[10, 20, 50]"
      @current-change="loadReconciliation"
      @size-change="handleSizeChange"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, watch } from "vue";
import { ElMessageBox } from "element-plus";
import {
  confirmFinanceOrderReconciliationV2,
  getFinanceOrderReconciliationV2,
  type FinanceOrderDetailVo,
  type FinanceOrderReconciliationVo,
  type OrderIdLike
} from "@/api/fortune/finance-order-v2";
import { message } from "@/utils/message";
import {
  ORDER_STATUS_LABELS,
  sanitizeRawEnumLeak,
  translateReconciliationIssue
} from "./utils/order-contract";
import { formatOrderAmountText } from "./utils/order-money";

const props = defineProps<{
  bookId: OrderIdLike;
  focusOrderId?: OrderIdLike;
  orderDetail?: FinanceOrderDetailVo | null;
  settlementPercent?: number;
}>();

const emits = defineEmits<{
  (e: "mutated", payload: { bookId: OrderIdLike; orderId: OrderIdLike }): void;
}>();

const loading = ref(false);
const confirming = ref(false);
const rows = ref<Array<FinanceOrderReconciliationVo>>([]);
const requestSeq = ref(0);
const pagination = reactive({
  currentPage: 1,
  pageSize: 10,
  total: 0
});

function formatAmount(value: string | null | undefined) {
  return formatOrderAmountText(value, { emptyText: "-" });
}

function formatIssueCode(code: string) {
  return translateReconciliationIssue(code);
}

function formatStatus(status?: number | null) {
  if (status == null) return "-";
  return ORDER_STATUS_LABELS[status] ?? `状态(${status})`;
}

function formatNote(note?: string | null) {
  return sanitizeRawEnumLeak(note, "-");
}

async function loadReconciliation() {
  const seq = ++requestSeq.value;
  loading.value = true;
  try {
    const page = await getFinanceOrderReconciliationV2(props.bookId, {
      pageNum: pagination.currentPage,
      pageSize: pagination.pageSize
    });
    if (seq !== requestSeq.value) return;
    rows.value = page.rows ?? [];
    pagination.total = page.total ?? 0;
  } catch (e) {
    if (seq === requestSeq.value) {
      message((e as Error)?.message || "核对记录查询失败", { type: "error" });
    }
  } finally {
    if (seq === requestSeq.value) loading.value = false;
  }
}

function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.currentPage = 1;
  loadReconciliation();
}

function canConfirm(row: FinanceOrderReconciliationVo) {
  return row.orderId != null && row.version != null;
}

function createRequestId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function handleConfirm(row: FinanceOrderReconciliationVo) {
  if (!canConfirm(row)) return;
  const orderId = row.orderId as OrderIdLike;
  const issueText =
    (row.issueCodes ?? []).map(code => formatIssueCode(code)).join("、") ||
    "无";
  const text = `确认单据 #${orderId} 已完成人工核对？待核对事项：${issueText}。确认后该单据将恢复正常记账并计入统计。`;
  try {
    await ElMessageBox.confirm(text, "确认单据已核对？", {
      type: "warning",
      confirmButtonText: "确认无误",
      cancelButtonText: "取消"
    });
  } catch {
    return;
  }

  if (confirming.value) return;
  confirming.value = true;
  try {
    await confirmFinanceOrderReconciliationV2(props.bookId, orderId, {
      requestId: createRequestId(),
      expectedVersion: row.version as OrderIdLike
    });
    message("单据已确认核对", { type: "success" });
    emits("mutated", { bookId: props.bookId, orderId });
    await loadReconciliation();
  } catch (e) {
    message((e as Error)?.message || "单据核对确认失败", { type: "error" });
  } finally {
    confirming.value = false;
  }
}

function exportReport() {
  const headers = [
    "生成时间",
    "账本ID",
    "单据编号",
    "流水编号",
    "待核对事项",
    "历史状态",
    "历史流出",
    "历史流入",
    "测算待结清",
    "核对说明"
  ];
  const csvRows = rows.value.map(row => [
    new Date().toISOString(),
    props.bookId,
    row.orderId ?? "",
    row.billId ?? "",
    (row.issueCodes ?? []).map(code => formatIssueCode(code)).join(" | "),
    formatStatus(row.originalStatus),
    row.originalOutAmount ?? "",
    row.originalInAmount ?? "",
    row.candidatePendingAmount ?? "",
    formatNote(row.note)
  ]);
  const csv = [headers, ...csvRows]
    .map(cols =>
      cols.map(col => `"${String(col).replace(/"/g, '""')}"`).join(",")
    )
    .join("\n");
  const blob = new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `finance-order-reconciliation-${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

watch(
  () => props.bookId,
  () => {
    pagination.currentPage = 1;
    loadReconciliation();
  }
);

onMounted(loadReconciliation);

defineExpose({
  rows,
  loading,
  confirming,
  handleConfirm,
  formatIssueCode,
  loadReconciliation
});
</script>

<style scoped lang="scss">
.order-reconciliation {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.progress-summary-card {
  padding: 10px 14px;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.reconciliation-toolbar {
  .el-alert {
    flex: 1;
  }
}

.reconciliation-pagination {
  justify-content: flex-end;
}
</style>
