<template>
  <div class="main space-y-3">
    <!-- 顶部 4 卡核心资产概览 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      <div
        class="rounded-xl bg-bg_color border border-[var(--el-border-color-lighter)] p-3 shadow-sm"
      >
        <div
          class="flex items-center justify-between text-xs text-[var(--el-text-color-secondary)]"
        >
          <span>存续定存总本金 ({{ overviewBookCurrency }})</span>
          <el-popover
            v-if="(overview?.currencyBreakdown?.length ?? 0) > 0"
            placement="bottom"
            :width="280"
            trigger="hover"
          >
            <template #reference>
              <el-tag size="small" effect="plain" class="cursor-pointer">
                {{ overview?.currencyBreakdown?.length }} 币种明细
              </el-tag>
            </template>
            <div class="space-y-1.5 text-xs">
              <div class="font-semibold mb-1">各原币种存续本金分布</div>
              <div
                v-for="cb in overview?.currencyBreakdown ?? []"
                :key="cb.currencyCode"
                class="flex items-center justify-between"
              >
                <span>{{ cb.currencyCode }} ({{ cb.activeCount }}笔)</span>
                <span class="font-mono font-semibold">
                  {{
                    formatMoneyByCurrency(cb.activePrincipal, cb.currencyCode)
                  }}
                </span>
              </div>
            </div>
          </el-popover>
        </div>
        <div
          class="text-xl font-bold font-mono mt-1 text-[var(--el-color-primary)]"
        >
          {{
            formatMoneyByCurrency(
              overview?.activePrincipalConverted ?? 0,
              overviewBookCurrency
            )
          }}
        </div>
        <div class="text-xs text-[var(--el-text-color-secondary)] mt-1">
          存续 {{ overview?.activeCount ?? 0 }} 笔 · 已到期
          {{ overview?.maturedCount ?? 0 }} 笔
          <span
            v-if="overview?.fxConversionIncomplete"
            class="text-amber-600 ml-1"
          >
            (部分外币缺汇率)
          </span>
        </div>
      </div>

      <div
        class="rounded-xl bg-bg_color border border-[var(--el-border-color-lighter)] p-3 shadow-sm"
      >
        <div class="text-xs text-[var(--el-text-color-secondary)]">
          存续综合加权年化利率
        </div>
        <div class="text-xl font-bold font-mono mt-1">
          {{ formatAnnualRate(overview?.weightedAvgAnnualRate ?? 0) }}
        </div>
        <div class="text-xs text-[var(--el-text-color-secondary)] mt-1">
          按存续本金折算权重实时计算
        </div>
      </div>

      <div
        class="rounded-xl bg-bg_color border border-[var(--el-border-color-lighter)] p-3 shadow-sm"
      >
        <div class="text-xs text-[var(--el-text-color-secondary)]">
          存续预计总利息 ({{ overviewBookCurrency }})
        </div>
        <div
          class="text-xl font-bold font-mono mt-1"
          style="color: var(--fortune-income-color)"
        >
          {{
            formatMoneyByCurrency(
              overview?.expectedActiveInterestConverted ?? 0,
              overviewBookCurrency
            )
          }}
        </div>
        <div class="text-xs text-[var(--el-text-color-secondary)] mt-1">
          历史累计已落袋：{{
            formatMoneyByCurrency(
              overview?.receivedInterestConverted ?? 0,
              overviewBookCurrency
            )
          }}
        </div>
      </div>

      <div
        class="rounded-xl bg-bg_color border border-[var(--el-border-color-lighter)] p-3 shadow-sm"
      >
        <div class="text-xs text-[var(--el-text-color-secondary)]">
          未来 30 天到期规模
        </div>
        <div class="text-xl font-bold font-mono mt-1 text-amber-600">
          {{
            formatMoneyByCurrency(
              overview?.upcoming30dMaturityAmountConverted ?? 0,
              overviewBookCurrency
            )
          }}
        </div>
        <div class="text-xs text-[var(--el-text-color-secondary)] mt-1">
          未来 30 天内共
          {{ overview?.upcoming30dMaturityCount ?? 0 }} 笔存单到期
        </div>
      </div>
    </div>

    <!-- 7 天窗口待确认付息 / 到期提醒条 -->
    <div
      v-if="reminders.length > 0"
      class="rounded-xl border border-amber-300 bg-amber-50/85 px-4 py-3"
    >
      <div class="flex items-center justify-between mb-2">
        <div class="text-sm font-semibold text-amber-900">
          近期付息与到期提醒（共 {{ reminders.length }} 项待确认入账）
        </div>
        <span class="text-xs text-amber-700">
          付息日前 7 天内及逾期未确认期次可一键确认回卡
        </span>
      </div>
      <div class="space-y-1.5 max-h-40 overflow-y-auto">
        <div
          v-for="rem in reminders"
          :key="rem.installmentId"
          class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/90 px-3 py-2 text-xs border border-amber-200"
        >
          <div class="flex flex-wrap items-center gap-2">
            <el-tag
              size="small"
              :type="Number(rem.overdueDays ?? 0) > 0 ? 'danger' : 'warning'"
            >
              {{ rem.reminderTypeDesc || "待确认" }}
            </el-tag>
            <span class="font-semibold text-gray-900">{{
              rem.depositName
            }}</span>
            <span class="text-gray-600">
              第 {{ rem.seq }} 期 · 计划日 {{ rem.dueDate }}
            </span>
            <span
              class="font-mono font-semibold"
              style="color: var(--fortune-income-color)"
            >
              利息
              {{ formatMoneyByCurrency(rem.interestAmount, rem.currencyCode) }}
            </span>
            <span
              v-if="Number(rem.principalAmount) > 0"
              class="font-mono text-[var(--el-color-primary)] font-semibold"
            >
              + 本金
              {{ formatMoneyByCurrency(rem.principalAmount, rem.currencyCode) }}
            </span>
          </div>
          <div class="flex items-center gap-2">
            <el-button
              link
              type="primary"
              size="small"
              @click="openDetail(rem.depositId)"
            >
              查看详情
            </el-button>
            <el-button
              v-if="canCurrentGroupActor"
              type="primary"
              size="small"
              @click="handleQuickConfirmReminder(rem)"
            >
              确认入账
            </el-button>
          </div>
        </div>
      </div>
    </div>

    <!-- 搜索筛选栏 -->
    <el-form
      ref="searchFormRef"
      :inline="true"
      :model="searchForm"
      class="search-form bg-bg_color w-[99/100] pl-8 pr-8 pt-[12px] fortune-grid-form rounded-xl"
    >
      <el-form-item v-show="isVisible(0)" label="所属分组：">
        <el-select
          v-model="selectedGroupId"
          filterable
          placeholder="请选择分组"
          @change="handleGroupChange"
        >
          <el-option
            v-for="g in groupOptions"
            :key="g.groupId"
            :label="g.groupName"
            :value="g.groupId"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(1)" label="所属账本：">
        <el-select
          v-model="searchForm.bookId"
          filterable
          placeholder="请选择账本"
          @change="handleBookChange"
        >
          <el-option
            v-for="b in bookOptions"
            :key="b.bookId"
            :label="b.bookName"
            :value="b.bookId"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(2)" label="存单状态：">
        <el-select v-model="searchForm.status" clearable placeholder="全部状态">
          <el-option
            v-for="st in DEPOSIT_STATUS_OPTIONS"
            :key="st.value"
            :label="st.label"
            :value="st.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(3)" label="存单名称：">
        <el-input
          v-model="searchForm.depositName"
          clearable
          placeholder="模糊搜索存单名称"
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <el-form-item v-show="isVisible(4)" label="关联账户：">
        <el-select
          v-model="searchForm.bankAccountId"
          clearable
          filterable
          placeholder="全部储蓄账户"
        >
          <el-option
            v-for="acc in checkingAccountOptions"
            :key="acc.accountId"
            :label="acc.accountName"
            :value="acc.accountId"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(5)" label="发卡机构：">
        <el-select
          v-model="searchForm.payeeId"
          clearable
          filterable
          placeholder="全部发卡机构"
        >
          <el-option
            v-for="p in payeeOptions"
            :key="p.payeeId"
            :label="p.payeeName"
            :value="p.payeeId"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(6)" label="币种：">
        <el-input
          v-model="searchForm.currencyCode"
          clearable
          maxlength="8"
          placeholder="如 CNY / USD"
        />
      </el-form-item>
      <FortuneSearchActions
        v-model:expanded="expanded"
        :loading="loading"
        :show-expand="canExpand"
        @search="onSearch"
        @reset="resetSearch"
      />
    </el-form>

    <!-- 存单台账主表格 -->
    <PureTableBar title="定期存单管理" :columns="columns" @refresh="refreshAll">
      <template #buttons>
        <el-button
          v-if="canCurrentGroupActor"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          :disabled="!searchForm.bookId"
          @click="openAddModal(null)"
        >
          新建存单
        </el-button>

        <el-button
          type="success"
          :disabled="!searchForm.bookId"
          @click="openShareOverview"
        >
          {{
            selectedRows.length > 0
              ? `分享已选存单 (${selectedRows.length})`
              : "分享家庭存单海报/PDF"
          }}
        </el-button>

        <el-dropdown @command="handleExportCommand">
          <el-button
            type="warning"
            :icon="useRenderIcon(Download)"
            :disabled="!searchForm.bookId"
          >
            导出台账
            <el-icon class="el-icon--right"><arrow-down /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="human">
                人读 Excel 导出（财务核对台账）
              </el-dropdown-item>
              <el-dropdown-item command="machine">
                机读 JSON 导出（全量分期备份）
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </template>

      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          row-key="depositId"
          border
          align-whole="center"
          showOverflowTooltip
          :loading="loading"
          :size="size"
          adaptive
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="pagination"
          :paginationSmall="size === 'small'"
          :header-cell-style="{
            background: 'var(--el-table-row-hover-bg-color)',
            color: 'var(--el-text-color-primary)'
          }"
          @selection-change="handleSelectionChange"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <template #depositName="{ row }">
            <div class="text-left">
              <el-link
                type="primary"
                :underline="false"
                class="font-semibold"
                @click="openDetail(row.depositId)"
              >
                {{ row.depositName }}
              </el-link>
              <div
                class="text-xs text-[var(--el-text-color-secondary)] flex items-center gap-1.5 mt-0.5"
              >
                <span v-if="row.payeeName">{{ row.payeeName }} ·</span>
                <span>{{ row.bankAccountName || "-" }}</span>
                <el-tag
                  v-if="row.fundingMode === 2"
                  size="small"
                  type="info"
                  effect="plain"
                >
                  存量补录
                </el-tag>
              </div>
            </div>
          </template>

          <template #status="{ row }">
            <el-tag :type="statusTagType(row.status)" size="small">
              {{ row.statusDesc }}
            </el-tag>
          </template>

          <template #principal="{ row }">
            <span class="font-mono font-semibold">
              {{ formatMoneyByCurrency(row.principal, row.currencyCode) }}
            </span>
          </template>

          <template #annualRate="{ row }">
            <div>
              <div class="font-mono font-semibold">
                {{ formatAnnualRate(row.annualRate) }}
              </div>
              <div class="text-[11px] text-[var(--el-text-color-secondary)]">
                {{ row.dayCountTypeDesc }}
              </div>
            </div>
          </template>

          <template #termRange="{ row }">
            <div class="font-mono text-xs">
              <div>{{ row.startDate }} ~ {{ row.maturityDate }}</div>
              <div class="text-[var(--el-text-color-secondary)]">
                {{ row.termMonths }} 个月 · {{ row.interestTypeDesc }}
              </div>
            </div>
          </template>

          <template #interestProgress="{ row }">
            <div class="text-xs">
              <div class="font-mono">
                <span
                  class="font-semibold"
                  style="color: var(--fortune-income-color)"
                >
                  {{
                    formatMoneyByCurrency(
                      row.receivedInterest,
                      row.currencyCode
                    )
                  }}
                </span>
                <span class="text-[var(--el-text-color-secondary)]">
                  /
                  {{
                    formatMoneyByCurrency(row.totalInterest, row.currencyCode)
                  }}
                </span>
              </div>
              <div
                v-if="row.nextDueDate && row.status === 1"
                class="text-[11px] text-[var(--el-text-color-secondary)]"
              >
                下期 {{ row.nextDueDate }} (剩
                {{ row.remainingInstallmentCount }} 期)
              </div>
            </div>
          </template>

          <template #operation="{ row }">
            <div class="inline-flex items-center justify-center gap-2">
              <el-button link type="primary" @click="openDetail(row.depositId)">
                详情
              </el-button>
              <el-button
                link
                type="success"
                @click="openShareSingle(row.depositId)"
              >
                电子存单
              </el-button>
              <template v-if="canCurrentGroupActor">
                <el-button link type="primary" @click="openEditModal(row)">
                  编辑
                </el-button>
                <el-dropdown
                  v-if="hasMoreRowActions(row)"
                  trigger="click"
                  @command="
                    (cmd: 'earlyWithdraw' | 'rollover' | 'void') =>
                      handleRowActionCommand(cmd, row)
                  "
                >
                  <el-button
                    link
                    type="primary"
                    class="deposit-more-actions-trigger"
                  >
                    更多
                    <el-icon class="el-icon--right"><MoreFilled /></el-icon>
                  </el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item
                        v-if="row.status === 1"
                        command="earlyWithdraw"
                      >
                        提前支取
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="row.status === 2"
                        command="rollover"
                      >
                        到期续存
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="row.cleanEditable"
                        command="void"
                        :divided="row.status === 1 || row.status === 2"
                      >
                        <span class="text-[var(--el-color-danger)]"
                          >作废存单</span
                        >
                      </el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </template>
            </div>
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <!-- 新建 / 续存弹窗 -->
    <deposit-add
      v-if="searchForm.bookId"
      v-model="addModalVisible"
      :book-id="searchForm.bookId"
      :accounts="accountOptions"
      :payee-options="payeeOptions"
      :income-category-options="incomeCategoryOptions"
      :rollover-preset="rolloverPreset"
      @success="refreshAll"
    />

    <!-- 分级编辑弹窗 -->
    <deposit-edit
      v-if="searchForm.bookId"
      v-model="editModalVisible"
      :book-id="searchForm.bookId"
      :row="editingRow"
      :accounts="accountOptions"
      :payee-options="payeeOptions"
      :income-category-options="incomeCategoryOptions"
      @success="refreshAll"
    />

    <!-- 提前支取弹窗 -->
    <deposit-early-withdraw
      v-model="earlyWithdrawVisible"
      :deposit="earlyWithdrawRow"
      @success="refreshAll"
    />

    <!-- 提醒快捷确认弹窗 -->
    <deposit-confirm-dialog
      v-model="quickConfirmVisible"
      :deposit="quickConfirmDeposit"
      :installment="quickConfirmInstallment"
      @success="refreshAll"
      @rollover="openAddModal"
    />

    <!-- 存单详情抽屉 -->
    <deposit-detail
      v-if="searchForm.bookId && selectedGroupId"
      v-model="detailDrawerVisible"
      :group-id="selectedGroupId"
      :book-id="searchForm.bookId"
      :deposit-id="detailDepositId"
      :accounts="accountOptions"
      :can-actor="canCurrentGroupActor"
      @refresh="refreshAll"
      @edit="openEditModal"
      @early-withdraw="openEarlyWithdrawModal"
      @share-single="openShareSingle"
      @rollover="openAddModal"
    />

    <!-- 家庭财富分享海报与电子存单工作台 -->
    <deposit-share-modal
      v-if="searchForm.bookId"
      v-model="shareModalVisible"
      :book-id="searchForm.bookId"
      :initial-mode="shareInitialMode"
      :deposit-ids="shareDepositIds"
      :initial-selected-deposit-id="shareSelectedDepositId"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute } from "vue-router";
import dayjs from "dayjs";
import PureTable from "@pureadmin/table";
import { PureTableBar } from "@/components/RePureTableBar";
import { ElMessageBox } from "element-plus";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import AddFill from "@iconify-icons/ri/add-circle-line";
import Download from "@iconify-icons/ep/download";
import { ArrowDown, MoreFilled } from "@element-plus/icons-vue";
import FortuneSearchActions from "@/views/fortune/components/FortuneSearchActions.vue";
import { useResponsiveForm } from "@/views/fortune/hooks/useResponsiveForm";

import {
  exportDepositHumanExcelApi,
  exportDepositMachineJsonApi,
  getDepositOverview,
  getDepositPage,
  getDepositReminders,
  voidDepositApi,
  type FortuneDepositListVo,
  type FortuneDepositOverviewVo,
  type FortuneDepositQuery,
  type FortuneDepositReminderVo
} from "@/api/fortune/deposit";
import {
  getDefaultGroupId,
  getEnableGroupList,
  type GroupVo
} from "@/api/fortune/group";
import { getEnableBookList, type BookVo } from "@/api/fortune/book";
import { getEnableAccountList, type AccountVo } from "@/api/fortune/account";
import { getEnablePayeeList, type PayeeVo } from "@/api/fortune/payee";
import { getEnableCategoryList, type CategoryVo } from "@/api/fortune/category";
import { canGroupActorRole } from "@/utils/fortunePerm";
import { formatMoneyByCurrency } from "@/utils/currency";
import { formatAnnualRate } from "@/utils/chineseCurrency";
import { DEPOSIT_STATUS_OPTIONS } from "@/utils/depositContract";
import { message } from "@/utils/message";

import DepositAdd from "./deposit-add.vue";
import DepositEdit from "./deposit-edit.vue";
import DepositEarlyWithdraw from "./deposit-early-withdraw.vue";
import DepositDetail from "./deposit-detail.vue";
import DepositShareModal from "./deposit-share-modal.vue";
import DepositConfirmDialog, {
  type ConfirmDepositContext,
  type ConfirmInstallmentContext,
  type RolloverPresetPayload
} from "./deposit-confirm-dialog.vue";
import type { ShareRenderMode } from "./utils/posterRenderer";

/** 与 V1.9.0__upgrade_v1_9_0.sql router_name 严格对齐 */
defineOptions({
  name: "FortuneDeposit"
});

const route = useRoute();
const { expanded, canExpand, isVisible } = useResponsiveForm(7);
const loading = ref(false);
const selectedGroupId = ref<number>();
const groupOptions = ref<GroupVo[]>([]);
const bookOptions = ref<BookVo[]>([]);
const accountOptions = ref<AccountVo[]>([]);
const payeeOptions = ref<PayeeVo[]>([]);
const incomeCategoryOptions = ref<CategoryVo[]>([]);

const overview = ref<FortuneDepositOverviewVo | null>(null);
const reminders = ref<FortuneDepositReminderVo[]>([]);
const dataList = ref<FortuneDepositListVo[]>([]);
const selectedRows = ref<FortuneDepositListVo[]>([]);

const searchForm = reactive<FortuneDepositQuery>({
  bookId: undefined,
  status: null,
  depositName: null,
  bankAccountId: null,
  payeeId: null,
  currencyCode: null,
  pageNum: 1,
  pageSize: 10
});

const pagination = reactive({
  total: 0,
  pageSize: 10,
  pageSizes: [10, 20, 50, 100],
  currentPage: 1,
  background: true
});

const addModalVisible = ref(false);
const rolloverPreset = ref<RolloverPresetPayload | null>(null);
const editModalVisible = ref(false);
const editingRow = ref<FortuneDepositListVo | null>(null);
const earlyWithdrawVisible = ref(false);
const earlyWithdrawRow = ref<FortuneDepositListVo | null>(null);
const detailDrawerVisible = ref(false);
const detailDepositId = ref<number | null>(null);

const quickConfirmVisible = ref(false);
const quickConfirmDeposit = ref<ConfirmDepositContext | null>(null);
const quickConfirmInstallment = ref<ConfirmInstallmentContext | null>(null);

const shareModalVisible = ref(false);
const shareInitialMode = ref<ShareRenderMode>("OVERVIEW");
const shareDepositIds = ref<number[] | undefined>(undefined);
const shareSelectedDepositId = ref<number | null>(null);

const checkingAccountOptions = computed(() =>
  accountOptions.value.filter(acc => Number(acc.accountType) === 1)
);

const currentBook = computed(() =>
  bookOptions.value.find(b => Number(b.bookId) === Number(searchForm.bookId))
);

const overviewBookCurrency = computed(
  () =>
    overview.value?.bookCurrency || currentBook.value?.defaultCurrency || "CNY"
);

const canCurrentGroupActor = computed(() => {
  const g = groupOptions.value.find(
    item => Number(item.groupId) === Number(selectedGroupId.value)
  );
  return canGroupActorRole(g?.roleType);
});

const columns: TableColumnList = [
  {
    type: "selection",
    width: 48,
    align: "center"
  },
  {
    label: "存单名称 / 机构账户",
    prop: "depositName",
    slot: "depositName",
    minWidth: 230,
    align: "left",
    showOverflowTooltip: false
  },
  {
    label: "状态",
    prop: "status",
    slot: "status",
    width: 100,
    showOverflowTooltip: false
  },
  {
    label: "存入本金",
    prop: "principal",
    slot: "principal",
    minWidth: 140,
    align: "right"
  },
  {
    label: "年利率 / 基准",
    prop: "annualRate",
    slot: "annualRate",
    minWidth: 145,
    showOverflowTooltip: false
  },
  {
    label: "起存 / 到期日",
    prop: "maturityDate",
    slot: "termRange",
    minWidth: 200,
    showOverflowTooltip: false
  },
  {
    label: "已落袋 / 预计总利息",
    prop: "totalInterest",
    slot: "interestProgress",
    minWidth: 190,
    showOverflowTooltip: false
  },
  {
    label: "备注",
    prop: "remark",
    minWidth: 140,
    align: "left"
  },
  {
    label: "操作",
    slot: "operation",
    fixed: "right",
    width: 220,
    showOverflowTooltip: false
  }
];

function statusTagType(status: number) {
  if (status === 2) return "success";
  if (status === 3) return "warning";
  return "primary";
}

onMounted(async () => {
  const [groupRes, defaultGroupRes] = await Promise.all([
    getEnableGroupList(),
    getDefaultGroupId()
  ]);
  groupOptions.value = groupRes.data ?? [];
  if (groupOptions.value.length === 0) {
    message("请先启用或创建分组");
    return;
  }
  const routeGroupId = route.query.groupId
    ? Number(route.query.groupId)
    : undefined;
  const preferredGroupId = routeGroupId || defaultGroupRes.data;
  selectedGroupId.value = groupOptions.value.some(
    g => Number(g.groupId) === Number(preferredGroupId)
  )
    ? preferredGroupId
    : groupOptions.value[0]?.groupId;

  await loadBooksAndAccounts();
  await loadBookDictionaries();
  await refreshAll();
});

async function loadBooksAndAccounts() {
  if (!selectedGroupId.value) {
    bookOptions.value = [];
    accountOptions.value = [];
    searchForm.bookId = undefined;
    return;
  }
  const [booksRes, accRes] = await Promise.all([
    getEnableBookList(selectedGroupId.value),
    getEnableAccountList(selectedGroupId.value)
  ]);
  bookOptions.value = booksRes.data ?? [];
  accountOptions.value = accRes.data ?? [];

  const defaultBookId = groupOptions.value.find(
    g => Number(g.groupId) === Number(selectedGroupId.value)
  )?.defaultBookId;
  searchForm.bookId = bookOptions.value.some(
    b => Number(b.bookId) === Number(defaultBookId)
  )
    ? defaultBookId
    : bookOptions.value[0]?.bookId;
}

async function loadBookDictionaries() {
  if (!searchForm.bookId) {
    payeeOptions.value = [];
    incomeCategoryOptions.value = [];
    return;
  }
  const [payeeRes, catRes] = await Promise.all([
    getEnablePayeeList(searchForm.bookId, 2),
    getEnableCategoryList(searchForm.bookId, 2)
  ]);
  payeeOptions.value = payeeRes.data ?? [];
  incomeCategoryOptions.value = catRes.data ?? [];
}

async function handleGroupChange() {
  searchForm.bankAccountId = null;
  searchForm.payeeId = null;
  await loadBooksAndAccounts();
  await loadBookDictionaries();
  await refreshAll();
}

async function handleBookChange() {
  searchForm.payeeId = null;
  pagination.currentPage = 1;
  searchForm.pageNum = 1;
  await loadBookDictionaries();
  await refreshAll();
}

async function fetchOverviewAndReminders() {
  if (!searchForm.bookId) {
    overview.value = null;
    reminders.value = [];
    return;
  }
  const [ovRes, remRes] = await Promise.all([
    getDepositOverview(searchForm.bookId),
    getDepositReminders(searchForm.bookId)
  ]);
  overview.value = ovRes.data;
  reminders.value = remRes.data ?? [];
}

async function onSearch() {
  if (!searchForm.bookId) {
    dataList.value = [];
    pagination.total = 0;
    return;
  }
  loading.value = true;
  try {
    const res = await getDepositPage({
      ...searchForm,
      currencyCode: searchForm.currencyCode?.trim() || undefined
    });
    dataList.value = res.data?.rows ?? [];
    pagination.total = res.data?.total ?? 0;
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "查询存单列表失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

async function refreshAll() {
  await Promise.all([fetchOverviewAndReminders(), onSearch()]);
}

function resetSearch() {
  searchForm.status = null;
  searchForm.depositName = null;
  searchForm.bankAccountId = null;
  searchForm.payeeId = null;
  searchForm.currencyCode = null;
  pagination.currentPage = 1;
  searchForm.pageNum = 1;
  onSearch();
}

function handleSelectionChange(rows: FortuneDepositListVo[]) {
  selectedRows.value = rows ?? [];
}

function handleSizeChange(size: number) {
  pagination.pageSize = size;
  searchForm.pageSize = size;
  onSearch();
}

function handleCurrentChange(page: number) {
  pagination.currentPage = page;
  searchForm.pageNum = page;
  onSearch();
}

function openAddModal(preset: RolloverPresetPayload | null) {
  detailDrawerVisible.value = false;
  rolloverPreset.value = preset;
  addModalVisible.value = true;
}

function openEditModal(row: FortuneDepositListVo) {
  editingRow.value = row;
  editModalVisible.value = true;
}

function openEarlyWithdrawModal(row: FortuneDepositListVo) {
  earlyWithdrawRow.value = row;
  earlyWithdrawVisible.value = true;
}

function openDetail(depositId: number) {
  detailDepositId.value = depositId;
  detailDrawerVisible.value = true;
}

function openShareOverview() {
  shareInitialMode.value = "OVERVIEW";
  shareDepositIds.value =
    selectedRows.value.length > 0
      ? selectedRows.value.map(r => r.depositId)
      : undefined;
  shareSelectedDepositId.value =
    selectedRows.value.length === 1 ? selectedRows.value[0].depositId : null;
  shareModalVisible.value = true;
}

function openShareSingle(depositId: number) {
  shareInitialMode.value = "CERTIFICATE";
  shareDepositIds.value = [depositId];
  shareSelectedDepositId.value = depositId;
  shareModalVisible.value = true;
}

function handleQuickConfirmReminder(rem: FortuneDepositReminderVo) {
  if (!searchForm.bookId) return;
  const matchedRow = dataList.value.find(
    d => Number(d.depositId) === Number(rem.depositId)
  );
  quickConfirmDeposit.value = {
    bookId: searchForm.bookId,
    depositId: rem.depositId,
    depositName: rem.depositName,
    currencyCode: rem.currencyCode,
    bankAccountId: matchedRow?.bankAccountId,
    bankAccountName: rem.bankAccountName || matchedRow?.bankAccountName,
    payeeId: matchedRow?.payeeId,
    interestCategoryId: matchedRow?.interestCategoryId,
    dayCountType: matchedRow?.dayCountType,
    termMonths: matchedRow?.termMonths,
    interestType: matchedRow?.interestType,
    payFrequency: matchedRow?.payFrequency,
    annualRate: matchedRow?.annualRate
  };
  quickConfirmInstallment.value = {
    installmentId: rem.installmentId,
    seq: rem.seq,
    dueDate: rem.dueDate,
    interestAmount: rem.interestAmount,
    principalAmount: rem.principalAmount
  };
  quickConfirmVisible.value = true;
}

function hasMoreRowActions(row: FortuneDepositListVo): boolean {
  return Boolean(row.status === 1 || row.status === 2 || row.cleanEditable);
}

async function handleRowActionCommand(
  cmd: "earlyWithdraw" | "rollover" | "void",
  row: FortuneDepositListVo
) {
  if (cmd === "earlyWithdraw") {
    openEarlyWithdrawModal(row);
    return;
  }
  if (cmd === "rollover") {
    handleRowRollover(row);
    return;
  }
  if (cmd === "void") {
    try {
      await ElMessageBox.confirm(
        `确认作废存单【${row.depositName}】并自动回滚建单本金流水吗？`,
        "作废存单确认",
        {
          type: "warning",
          confirmButtonText: "确认作废",
          cancelButtonText: "取消"
        }
      );
      await handleVoidDeposit(row);
    } catch {
      // 用户取消作废
    }
  }
}

function handleRowRollover(row: FortuneDepositListVo) {
  openAddModal({
    depositName: `${row.depositName}-续存`,
    bankAccountId: row.bankAccountId,
    payeeId: row.payeeId ?? null,
    interestCategoryId: row.interestCategoryId ?? null,
    dayCountType: row.dayCountType,
    termMonths: row.termMonths,
    interestType: row.interestType,
    payFrequency: row.payFrequency ?? null,
    annualRate: row.annualRate,
    principal: Number(row.principal),
    startDate: dayjs().format("YYYY-MM-DD")
  });
}

async function handleVoidDeposit(row: FortuneDepositListVo) {
  if (!searchForm.bookId) return;
  loading.value = true;
  try {
    await voidDepositApi({
      bookId: searchForm.bookId,
      depositId: row.depositId
    });
    message(`已作废存单【${row.depositName}】并回滚建单流水`, {
      type: "success"
    });
    await refreshAll();
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "作废存单失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

async function handleExportCommand(cmd: "human" | "machine") {
  if (!searchForm.bookId) return;
  const exportQuery: FortuneDepositQuery = {
    ...searchForm,
    depositIds:
      selectedRows.value.length > 0
        ? selectedRows.value.map(r => r.depositId)
        : undefined
  };
  const dateSuffix = dayjs().format("YYYYMMDD");
  if (cmd === "human") {
    await exportDepositHumanExcelApi(
      exportQuery,
      `定期存单台账_${dateSuffix}.xlsx`
    );
  } else {
    await exportDepositMachineJsonApi(
      exportQuery,
      `定期存单档案备份_${dateSuffix}.json`
    );
  }
}
</script>
