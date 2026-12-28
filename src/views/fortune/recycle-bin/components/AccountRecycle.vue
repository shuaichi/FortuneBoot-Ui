<template>
  <div>
    <el-form
      ref="formRef"
      :inline="true"
      :model="searchForm"
      class="search-form bg-bg_color w-[99/100] pl-8 pr-8 pt-[12px] fortune-grid-form"
    >
      <el-form-item v-show="isVisible(0)" label="所属分组：" prop="groupId">
        <el-select
          v-model="searchForm.groupId"
          placeholder="请选择分组"
          filterable
        >
          <el-option
            v-for="item in groupOptions"
            :key="item.groupId"
            :label="item.groupName"
            :value="item.groupId"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(1)" label="账户类型：" prop="accountType">
        <el-select
          v-model="searchForm.accountType"
          placeholder="请选择账户类型"
          clearable
          filterable
        >
          <el-option
            v-for="item in accountTypeOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(2)" label="账户名称：" prop="accountName">
        <el-input
          v-model="searchForm.accountName"
          placeholder="请输入账户名称"
          clearable
        />
      </el-form-item>
      <el-form-item class="fortune-search-buttons">
        <el-button
          type="primary"
          :icon="useRenderIcon(Search)"
          :loading="loading"
          @click="onSearch()"
        >
          搜索
        </el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="resetForm()">
          重置
        </el-button>
        <el-button
          v-show="width <= 1280"
          type="text"
          @click="expanded = !expanded"
        >
          {{ expanded ? "收起" : "展开" }}
        </el-button>
      </el-form-item>
    </el-form>
    <PureTableBar title="账户回收站" :columns="columns" @refresh="onSearch">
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
          :paginationSmall="size === 'small'"
          :header-cell-style="{
            background: 'var(--el-table-row-hover-bg-color)',
            color: 'var(--el-text-color-primary)'
          }"
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <!-- 操作列 -->
          <template #operation="{ row }">
            <span v-if="row.accountType === 5" class="text-xs text-gray-400">
              系统托管只读
            </span>
            <template v-else-if="canManageRecycle">
              <el-popconfirm
                :title="`确认恢复【${row.accountName}】账户吗？`"
                @confirm="handlePutBack(row)"
              >
                <template #reference>
                  <el-button link type="primary">恢复</el-button>
                </template>
              </el-popconfirm>
              <el-popconfirm
                :title="`确认删除【${row.accountName}】账户吗？数据一旦删除，将不可恢复！`"
                @confirm="handleRemove(row)"
              >
                <template #reference>
                  <el-button link type="danger">删除</el-button>
                </template>
              </el-popconfirm>
            </template>
            <span v-else class="text-xs text-gray-400">只读</span>
          </template>
        </pure-table>
      </template>
    </PureTableBar>
  </div>
</template>
<script setup lang="ts">
import PureTableBar from "@/components/RePureTableBar/src/bar";
import Search from "@iconify-icons/ep/search";
import PureTable from "@pureadmin/table";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { computed, onMounted, reactive, ref, watch, h } from "vue";
import { canGroupActorRole } from "@/utils/fortunePerm";
import { IconifyIconOnline } from "@/components/ReIcon";
import { getAccountIcon } from "@/utils/accountIcon";
import {
  accountPutBackApi,
  AccountQuery,
  accountRemoveApi,
  AccountVo,
  getFortuneAccountPage
} from "@/api/fortune/account";
import Refresh from "@iconify-icons/ep/refresh";
import {
  getDefaultGroupId,
  getEnableGroupList,
  GroupVo
} from "@/api/fortune/group";
import { message } from "@/utils/message";
import { getCurrencySymbol } from "@/utils/currency";
import { useResponsiveForm } from "@/views/fortune/hooks/useResponsiveForm";

const searchForm = reactive<AccountQuery>({
  recycleBin: true
});
const groupOptions = ref<Array<GroupVo>>();
const defaultGroup = ref<number>();
const accountTypeOptions = ref([
  { label: "活期", value: 1 },
  { label: "信用", value: 2 },
  { label: "资产", value: 3 },
  { label: "贷款", value: 4 },
  { label: "固定存款", value: 5 }
]);
const loading = ref(false);
const dataList = ref<Array<AccountVo>>();

const pagination = reactive({
  total: 0,
  pageSize: 10,
  pageSizes: [10, 20, 50, 100],
  currentPage: 1,
  background: true
});

const columns: TableColumnList = [
  {
    label: "账户名称",
    prop: "accountName",
    minWidth: 150,
    align: "left",
    cellRenderer: ({ row }) => {
      const icon = getAccountIcon(row);
      return h("div", { class: "flex items-center whitespace-nowrap" }, [
        icon ? h(IconifyIconOnline, { icon, class: "mr-1 shrink-0" }) : null,
        h(
          "span",
          { class: "min-w-0 truncate", title: row.accountName },
          row.accountName
        )
      ]);
    }
  },
  {
    label: "账户类型",
    prop: "accountType",
    minWidth: 100,
    formatter: ({ accountType }) =>
      accountTypeOptions.value.find(t => t.value === accountType)?.label ?? "-"
  },
  {
    label: "币种",
    prop: "currencyCode",
    minWidth: 80
  },
  {
    label: "余额",
    prop: "balance",
    minWidth: 150,
    formatter: ({ balance, currencyCode }) => {
      if (!balance) {
        return "-";
      }
      const formattedAmount = balance
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ",");

      const symbol = getCurrencySymbol(currencyCode);

      if (symbol && symbol !== currencyCode) {
        return `${symbol} ${formattedAmount}`;
      } else if (currencyCode) {
        return `${currencyCode} ${formattedAmount}`;
      } else {
        return formattedAmount;
      }
    }
  },
  {
    label: "备注",
    prop: "remark",
    minWidth: 200
  },
  {
    label: "操作",
    slot: "operation",
    fixed: "right",
    minWidth: 180
  }
];

const canManageRecycle = computed(() => {
  const currentGroup = groupOptions.value?.find(
    g => g.groupId === searchForm.groupId
  );
  return canGroupActorRole(currentGroup?.roleType);
});

const { expanded, width, isVisible } = useResponsiveForm();

onMounted(async () => {
  const [groupRes, defaultGroupId] = await Promise.all([
    getEnableGroupList(),
    getDefaultGroupId()
  ]);
  groupOptions.value = groupRes.data ?? [];
  if (groupOptions.value.length === 0) {
    message("请先启用或创建分组");
    return;
  }
  defaultGroup.value = groupOptions.value.some(
    g => g.groupId === defaultGroupId.data
  )
    ? defaultGroupId.data
    : groupOptions.value[0].groupId;
  searchForm.groupId = defaultGroup.value;
});

watch(
  () => searchForm.groupId,
  async () => {
    await onSearch();
  }
);

async function onSearch() {
  if (!searchForm.groupId) {
    dataList.value = [];
    pagination.total = 0;
    return;
  }
  try {
    loading.value = true;
    const accountRes = await getFortuneAccountPage(searchForm);
    dataList.value = accountRes.data.rows;
    pagination.total = accountRes.data.total;
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "查询失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

async function resetForm() {
  searchForm.groupId = defaultGroup.value;
  searchForm.accountType = null;
  searchForm.accountName = null;
  await onSearch();
}

function handleSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  searchForm.pageSize = pageSize;
  onSearch();
}

function handleCurrentChange(currentPage: number) {
  pagination.currentPage = currentPage;
  searchForm.pageNum = currentPage;
  onSearch();
}

async function handlePutBack(row: AccountVo) {
  try {
    await accountPutBackApi(row.groupId, row.accountId);
    message("恢复成功");
    await onSearch();
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "操作失败", { type: "error" });
    }
  }
}

async function handleRemove(row: AccountVo) {
  try {
    await accountRemoveApi(row.groupId, row.accountId);
    message("删除成功");
    await onSearch();
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "操作失败", { type: "error" });
    }
  }
}
</script>
