<template>
  <div class="main">
    <!-- 待确认提醒条：有到期期次才显示，直接展示后端拼好的 text -->
    <el-alert
      v-for="r in reminders"
      :key="r.installmentId"
      class="deposit-reminder"
      type="warning"
      :closable="false"
      show-icon
    >
      <template #title>
        <div class="flex flex-wrap items-center gap-2">
          <span>{{ r.text }}</span>
          <span v-if="r.earlyDays > 0" class="text-blue-500"
            >距付息日还有 {{ r.earlyDays }} 天</span
          >
          <span v-else-if="r.overdueDays > 0" class="text-red-500"
            >逾期 {{ r.overdueDays }} 天</span
          >
          <span>¥{{ formatMoney(r.interestAmount) }}</span>
          <el-button type="primary" link @click="onConfirm(r)"
            >确认到账</el-button
          >
        </div>
      </template>
    </el-alert>

    <el-form
      ref="formRef"
      :inline="true"
      :model="searchForm"
      class="search-form bg-bg_color w-[99/100] pl-8 pr-8 pt-[12px] fortune-grid-form"
    >
      <el-form-item label="所属账本：" prop="bookId">
        <el-select
          v-model="searchForm.bookId"
          placeholder="请选择账本"
          filterable
          @change="onSearch"
        >
          <el-option
            v-for="item in bookOptions"
            :key="item.bookId"
            :label="item.bookName"
            :value="item.bookId"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="状态：" prop="status">
        <el-select
          v-model="searchForm.status"
          placeholder="全部"
          clearable
          @change="onSearch"
        >
          <el-option
            v-for="o in statusOptions"
            :key="o.value"
            :label="o.label"
            :value="o.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item class="fortune-search-buttons">
        <el-button
          type="primary"
          :icon="useRenderIcon(Search)"
          :loading="loading"
          @click="onSearch"
          >搜索</el-button
        >
        <el-button :icon="useRenderIcon(Refresh)" @click="resetForm"
          >重置</el-button
        >
      </el-form-item>
    </el-form>

    <PureTableBar title="存单管理" :columns="columns" @refresh="refresh">
      <template #buttons>
        <el-button
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openAddDialog"
          >新建存单</el-button
        >
        <el-button :icon="useRenderIcon(Download)" @click="exportHuman"
          >导出 Excel</el-button
        >
        <el-button :icon="useRenderIcon(Download)" @click="exportMachine"
          >导出 JSON</el-button
        >
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          border
          align-whole="center"
          showOverflowTooltip
          table-layout="auto"
          :loading="loading"
          :size="size"
          adaptive
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="pagination"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <template #depositName="{ row }">
            <el-button link type="primary" @click="openDetail(row)">{{
              row.depositName
            }}</el-button>
          </template>
          <template #status="{ row }">
            <el-tag :type="statusTagType(row.status)">{{
              row.statusDesc
            }}</el-tag>
          </template>
          <template #empty>
            <el-empty description="还没有存单，点右上新建" />
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <DepositAdd
      v-if="addVisible"
      v-model="addVisible"
      :book-id="searchForm.bookId"
      @success="onAddSuccess"
    />
    <DepositDetail
      v-if="detailVisible"
      v-model="detailVisible"
      :book-id="detailBookId"
      :deposit-id="detailDepositId"
      :initial="detailInitial"
      @confirmed="onDetailConfirmed"
    />
    <DepositConfirmDialog
      v-if="confirmVisible"
      v-model="confirmVisible"
      :book-id="searchForm.bookId"
      :deposit-id="confirmRow?.depositId ?? 0"
      :row="confirmRow"
      @confirmed="onConfirmDone"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import PureTable from "@pureadmin/table";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Search from "@iconify-icons/ep/search";
import Refresh from "@iconify-icons/ep/refresh";
import AddFill from "@iconify-icons/ri/add-circle-line";
import Download from "@iconify-icons/ep/download";
import {
  useDepositListHook,
  formatMoney,
  statusTagType
} from "@/views/fortune/deposit/utils/hook";
import type {
  DepositDetailVo,
  DepositListVo,
  DepositReminderVo
} from "@/api/fortune/deposit";
import DepositAdd from "@/views/fortune/deposit/deposit-add.vue";
import DepositDetail from "@/views/fortune/deposit/deposit-detail.vue";
import DepositConfirmDialog from "@/views/fortune/deposit/deposit-confirm-dialog.vue";

defineOptions({ name: "FortuneDeposit" });

const formRef = ref();
const addVisible = ref(false);
const detailVisible = ref(false);
const detailBookId = ref<number>(0);
const detailDepositId = ref<number>(0);
const detailInitial = ref<DepositDetailVo | null>(null);
// P1-2：提醒条确认到账走公用弹窗（含确认时间），提前7天同一条路
const confirmVisible = ref(false);
const confirmRow = ref<DepositReminderVo | null>(null);

const {
  loading,
  dataList,
  reminders,
  bookOptions,
  pagination,
  searchForm,
  statusOptions,
  initBooks,
  refresh,
  onSearch,
  handleSizeChange,
  handleCurrentChange,
  exportHuman,
  exportMachine
} = useDepositListHook();

const columns = [
  {
    label: "存单名称",
    prop: "depositName",
    slot: "depositName",
    minWidth: 160
  },
  {
    label: "本金",
    prop: "principal",
    formatter: ({ principal }: DepositListVo) => `¥${formatMoney(principal)}`
  },
  {
    label: "年利率(%)",
    prop: "annualRate",
    formatter: ({ annualRate }: DepositListVo) => formatMoney(annualRate)
  },
  { label: "期限(月)", prop: "termMonths", width: 90 },
  { label: "起存日", prop: "startDate", width: 120 },
  { label: "到期日", prop: "maturityDate", width: 120 },
  {
    label: "累计已收利息",
    prop: "receivedInterest",
    formatter: ({ receivedInterest }: DepositListVo) =>
      `¥${formatMoney(receivedInterest)}`
  },
  { label: "剩余期数", prop: "remainingInstallmentCount", width: 90 },
  { label: "下次付息日", prop: "nextDueDate", width: 120 },
  { label: "状态", prop: "status", slot: "status", width: 110 }
];

function resetForm() {
  searchForm.status = undefined;
  onSearch();
}

function openAddDialog() {
  addVisible.value = true;
}

function openDetail(row: DepositListVo) {
  detailBookId.value = searchForm.bookId;
  detailDepositId.value = row.depositId;
  detailInitial.value = null;
  detailVisible.value = true;
}

function onAddSuccess(detail: DepositDetailVo) {
  addVisible.value = false;
  void refresh();
  detailBookId.value = searchForm.bookId;
  detailDepositId.value = detail.depositId;
  detailInitial.value = detail;
  detailVisible.value = true;
}

/** P1-2：提醒条（含提前7天）点确认到账 → 打开公用确认弹窗，与到期确认同一条路 */
function onConfirm(r: DepositReminderVo) {
  confirmRow.value = r;
  confirmVisible.value = true;
}

/** 公用弹窗确认成功后刷新列表与提醒 */
async function onConfirmDone() {
  await refresh();
}

function onDetailConfirmed() {
  void refresh();
}

onMounted(initBooks);
</script>

<style scoped>
.deposit-reminder {
  margin-bottom: 8px;
}
</style>
