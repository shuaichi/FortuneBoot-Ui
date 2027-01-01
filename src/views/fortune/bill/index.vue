<template>
  <div class="main">
    <BillSearchForm
      v-model="searchForm"
      :loading="loading"
      :groupOptions="groupOptions"
      :bookOptions="bookOptions"
      :accountOptions="accountOptions"
      :billTypeOptions="[...billTypeOptions]"
      :categoryOptions="categoryOptions"
      :tagOptions="tagOptions"
      :payeeOptions="payeeOptions"
      :memberOptions="memberOptions"
      @search="onSearch"
      @reset="resetForm"
    />

    <PureTableBar :title="tableTitle" :columns="columns" @refresh="onSearch">
      <template #title>
        <p class="font-bold truncate text-sm sm:text-base">
          <span>账单管理　|　总收入：</span>
          <span class="font-mono" style="color: var(--fortune-income-color)"
            >{{ billStatistics?.income ?? 0 }}元</span
          >
          <span>　|　总支出：</span>
          <span class="font-mono" style="color: var(--fortune-expense-color)"
            >{{ billStatistics?.expense ?? 0 }}元</span
          >
          <span>　|　总结余：</span>
          <span class="font-mono">{{ billStatistics?.surplus ?? 0 }}元</span>
        </p>
      </template>
      <template #buttons>
        <el-button
          v-if="canCurrentGroupActor"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          :disabled="!searchForm.bookId"
          class="!ml-0"
          @click="openDialog('add', null)"
        >
          新增账单
        </el-button>
        <el-button
          v-if="canCurrentGroupActor"
          type="success"
          :icon="useRenderIcon(Upload)"
          :disabled="!searchForm.groupId"
          class="!ml-0"
          @click="importModalVisible = true"
        >
          导入账单
        </el-button>
        <el-dropdown @command="handleExportCommand">
          <el-button
            type="warning"
            :icon="useRenderIcon(Download)"
            class="!ml-0"
          >
            导出账单
            <el-icon class="el-icon--right"><arrow-down /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="view">
                导出账单（查看用）
              </el-dropdown-item>
              <el-dropdown-item command="importable">
                导出账单（可再导入）
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          border
          align-whole="center"
          showOverflowTooltip
          :loading="loading"
          :size="size"
          adaptive
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="pagination"
          :default-sort="defaultSort"
          :paginationSmall="size === 'small'"
          :header-cell-style="{
            background: 'var(--el-table-row-hover-bg-color)',
            color: 'var(--el-text-color-primary)'
          }"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
          @sort-change="onSearch"
        >
          <template #operation="{ row }">
            <div
              v-if="canCurrentGroupActor"
              class="flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <el-button
                v-if="canInitiateRefund(row)"
                link
                type="warning"
                class="!ml-0"
                @click="openRefundDialog(row)"
              >
                退款
              </el-button>
              <el-button
                link
                type="success"
                class="!ml-0"
                :disabled="
                  !canCopyOrdinaryBill(row, resolveDepositPerm(row).allowCopy)
                "
                @click="openDialog('add', row)"
              >
                复制
              </el-button>
              <el-tooltip
                v-if="!resolveDepositPerm(row).allowEdit"
                :content="resolveDepositPerm(row).disableEditReason"
                placement="top"
              >
                <span class="inline-flex">
                  <el-button link type="primary" disabled class="!ml-0">
                    编辑
                  </el-button>
                </span>
              </el-tooltip>
              <el-button
                v-else
                link
                type="primary"
                class="!ml-0"
                :disabled="row.billType === 4"
                @click="openDialog('edit', row)"
              >
                编辑
              </el-button>
              <el-tooltip
                v-if="!resolveDepositPerm(row).allowDelete"
                :content="resolveDepositPerm(row).disableDeleteReason"
                placement="top"
              >
                <span class="inline-flex">
                  <el-button link type="danger" disabled class="!ml-0">
                    删除
                  </el-button>
                </span>
              </el-tooltip>
              <el-popconfirm
                v-else
                :title="
                  resolveDepositPerm(row).deleteConfirmHint ||
                  `确认删除【${row.title}】账单？`
                "
                @confirm="handleDelete(row)"
              >
                <template #reference>
                  <el-button link type="danger" class="!ml-0">删除</el-button>
                </template>
              </el-popconfirm>
            </div>
            <span v-else class="text-xs text-gray-400">只读</span>
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <bill-form
      v-if="modalVisible"
      v-model="modalVisible"
      :groupId="groupIdProp"
      :bookId="bookIdProp"
      :type="opType"
      :row="currentRow"
      @success="handleMutationSuccess"
    />

    <bill-import-dialog
      v-if="importModalVisible"
      v-model="importModalVisible"
      :group-id="searchForm.groupId"
      :book-id="searchForm.bookId"
      @success="onSearch"
    />

    <bill-refund-dialog
      v-model="refundDialogVisible"
      :origin-bill="refundOriginRow"
      :group-id="searchForm.groupId"
      :book-id="searchForm.bookId"
      :book-currency="currentBookCurrency"
      :initial-accounts="accountOptions"
      @success="handleRefundSuccess"
    />

    <bill-detail-drawer
      ref="detailDrawerRef"
      v-model="detailDrawerVisible"
      :bill="detailBillRow"
      :can-actor="canCurrentGroupActor"
      :default-currency="currentBookCurrency"
      @initiate-refund="openRefundDialog"
      @edit-bill="handleEditFromDrawer"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { canGroupActorRole } from "@/utils/fortunePerm";
import { getDepositBillPermissions } from "@/utils/depositContract";
import { emitter } from "@/utils/mitt";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import AddFill from "@iconify-icons/ri/add-circle-line";
import Download from "@iconify-icons/ep/download";
import Upload from "@iconify-icons/ep/upload";
import { ArrowDown } from "@element-plus/icons-vue";
import { PureTableBar } from "@/components/RePureTableBar";
import PureTable from "@pureadmin/table";
import { useRoute } from "vue-router";
import { message } from "@/utils/message";

import BillForm from "./bill-form.vue";
import BillImportDialog from "./bill-import-dialog.vue";
import BillSearchForm from "./components/bill-search-form.vue";
import BillRefundDialog from "./components/bill-refund-dialog.vue";
import BillDetailDrawer from "./components/bill-detail-drawer.vue";

import { useHook } from "./utils/hook";
import {
  canCopyOrdinaryBill,
  canInitiateRefund
} from "./utils/refund-contract";
import { BookVo, getEnableBookList } from "@/api/fortune/book";
import { AccountVo, getEnableAccountList } from "@/api/fortune/account";
import {
  getDefaultGroupId,
  getEnableGroupList,
  GroupVo
} from "@/api/fortune/group";
import { CategoryVo, getEnableCategoryList } from "@/api/fortune/category";
import { getEnablePayeeList, PayeeVo } from "@/api/fortune/payee";
import { getEnableTagList, TagVo } from "@/api/fortune/tag";
import { getEnableMemberList, MemberVo } from "@/api/fortune/member";
import type { BillVo } from "@/api/fortune/bill";

/** 组件name最好和菜单表中的router_name一致 */
defineOptions({
  name: "FortuneBill"
});

const opType = ref<"add" | "edit">("add");
const currentRow = ref<BillVo | null>(null);
const modalVisible = ref(false);
const importModalVisible = ref(false);
const refundDialogVisible = ref(false);
const refundOriginRow = ref<BillVo | null>(null);
const detailDrawerVisible = ref(false);
const detailBillRow = ref<BillVo | null>(null);
const detailDrawerRef = ref<InstanceType<typeof BillDetailDrawer> | null>(null);
const groupIdProp = ref();
const bookIdProp = ref();
const groupOptions = ref<Array<GroupVo>>([]);
const bookOptions = ref<Array<BookVo>>([]);
const accountOptions = ref<Array<AccountVo>>([]);
const categoryOptions = ref<Array<CategoryVo>>([]);
const payeeOptions = ref<Array<PayeeVo>>([]);
const tagOptions = ref<Array<TagVo>>([]);
const memberOptions = ref<Array<MemberVo>>([]);

const route = useRoute();

const {
  searchForm,
  dataList,
  columns,
  loading,
  pagination,
  defaultSort,
  billTypeOptions,
  billStatistics,
  onSearch,
  exportAllExcel,
  exportImportableExcel,
  handleDelete,
  resetForm,
  handleSizeChange,
  handleCurrentChange
} = useHook({
  onOpenDetail: async (row, jumpToOrigin) => {
    detailBillRow.value = row;
    detailDrawerVisible.value = true;
    if (jumpToOrigin) {
      await nextTick();
      await detailDrawerRef.value?.handleJumpToOriginBill();
    }
  }
});

function resolveDepositPerm(row?: BillVo | null) {
  return getDepositBillPermissions(row?.depositBillRole, row?.depositId);
}

function handleExportCommand(command: "view" | "importable") {
  if (command === "importable") {
    exportImportableExcel();
  } else {
    exportAllExcel();
  }
}

const canCurrentGroupActor = computed(() => {
  const currentGroup = groupOptions.value.find(
    g => g.groupId === searchForm.groupId
  );
  return canGroupActorRole(currentGroup?.roleType);
});

const currentBookCurrency = computed(() => {
  const currentBook = bookOptions.value.find(
    b => b.bookId === searchForm.bookId
  );
  const currentGroup = groupOptions.value.find(
    g => g.groupId === searchForm.groupId
  );
  return (
    currentBook?.defaultCurrency || currentGroup?.defaultCurrency || "CNY"
  );
});

const handleBillCreated = () => {
  onSearch();
};

onMounted(async () => {
  await initGroup();
  await initBookAndAccount();
  await onSearch();
  await initSearchSelect();
  emitter.on("billCreated", handleBillCreated);
});

onBeforeUnmount(() => {
  emitter.off("billCreated", handleBillCreated);
});

const initGroup = async () => {
  const groupRes = await getEnableGroupList();
  groupOptions.value = groupRes.data ?? [];
  if (groupOptions.value.length === 0) {
    message("请先启用或创建分组");
    searchForm.groupId = undefined;
    return;
  }
  const mountedGroupId = await getMountedGroupId();
  searchForm.groupId = groupOptions.value.some(
    g => g.groupId === mountedGroupId
  )
    ? mountedGroupId
    : groupOptions.value[0]?.groupId;
};

const getMountedGroupId = async () => {
  if (route.query.groupId) {
    return Number(route.query.groupId);
  }
  const defaultGroup = await getDefaultGroupId();
  return defaultGroup.data;
};

// 初始化账本和账户
const initBookAndAccount = async () => {
  if (!searchForm.groupId) {
    bookOptions.value = [];
    accountOptions.value = [];
    searchForm.bookId = undefined;
    return;
  }
  const [booksRes, accountsRes] = await Promise.all([
    getEnableBookList(searchForm.groupId),
    getEnableAccountList(searchForm.groupId)
  ]);
  bookOptions.value = booksRes.data ?? [];
  const defaultBookId = groupOptions.value.find(
    group => group.groupId === searchForm.groupId
  )?.defaultBookId;
  searchForm.bookId = bookOptions.value.some(b => b.bookId === defaultBookId)
    ? defaultBookId
    : bookOptions.value[0]?.bookId;
  accountOptions.value = accountsRes.data ?? [];

  if (route.query.accountId) {
    searchForm.accountId = Number(route.query.accountId);
  }
};

const initSearchSelect = async () => {
  if (!searchForm.bookId) {
    categoryOptions.value = [];
    payeeOptions.value = [];
    tagOptions.value = [];
    memberOptions.value = [];
    return;
  }
  const [categoryRes, payeeRes, tagRes, memberRes] = await Promise.all([
    getEnableCategoryList(searchForm.bookId, null),
    getEnablePayeeList(searchForm.bookId, null),
    getEnableTagList(searchForm.bookId, null),
    getEnableMemberList(searchForm.bookId)
  ]);
  categoryOptions.value = categoryRes.data;
  payeeOptions.value = payeeRes.data;
  tagOptions.value = tagRes.data;
  memberOptions.value = memberRes.data;
};

watch(
  () => searchForm.groupId,
  async () => {
    await initBookAndAccount();
  }
);
watch(
  () => searchForm.bookId,
  async () => {
    await onSearch();
    await initSearchSelect();
  }
);
const tableTitle = computed(() => {
  const statistics = billStatistics.value;

  return `账单管理　|　总收入：${statistics?.income ?? 0}元　|　总支出：${
    statistics?.expense ?? 0
  }元　|　总结余：${statistics?.surplus ?? 0}元`;
});

function openDialog(type: "add" | "edit", row?: BillVo | null) {
  opType.value = type;
  groupIdProp.value = searchForm.groupId;
  bookIdProp.value = searchForm.bookId;
  currentRow.value = row ?? null;
  modalVisible.value = true;
}

function openRefundDialog(row: BillVo) {
  if (!canInitiateRefund(row)) return;
  refundOriginRow.value = row;
  refundDialogVisible.value = true;
}

function handleEditFromDrawer(row: BillVo) {
  openDialog("edit", row);
}

async function handleMutationSuccess() {
  await onSearch();
  if (detailDrawerVisible.value) {
    await detailDrawerRef.value?.refreshActiveBillFromServer();
  }
}

async function handleRefundSuccess() {
  await onSearch();
  if (detailDrawerVisible.value) {
    await detailDrawerRef.value?.refreshActiveBillFromServer();
  }
}
</script>

<style scoped>
/* 页面特有样式可以在这里添加 */
</style>
