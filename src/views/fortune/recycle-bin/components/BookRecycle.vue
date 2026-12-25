<template>
  <div>
    <el-form
      ref="formRef"
      :inline="true"
      :model="searchForm"
      class="search-form bg-bg_color w-[99/100] pl-8 pr-8 pt-[12px] fortune-grid-form"
    >
      <!-- 账本表单内容 -->
      <el-form-item label="所属分组：" prop="groupId">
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
      <el-form-item label="账本名称：" prop="bookName">
        <el-input
          v-model="searchForm.bookName"
          placeholder="请输入账本名称"
          clearable
        />
      </el-form-item>
      <el-form-item class="fortune-search-buttons">
        <el-button
          type="primary"
          :icon="useRenderIcon(Search)"
          :loading="loading"
          @click="onSearch"
        >
          搜索
        </el-button>
        <el-button :icon="useRenderIcon(Refresh)" @click="resetForm()">
          重置
        </el-button>
      </el-form-item>
    </el-form>
    <PureTableBar title="账本回收站" :columns="columns" @refresh="onSearch">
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
          <template #operation="{ row }">
            <el-popconfirm
              v-if="canRestore"
              :title="`确认恢复【${row.bookName}】账本吗？`"
              @confirm="handlePutBack(row)"
            >
              <template #reference>
                <el-button link type="primary">恢复</el-button>
              </template>
            </el-popconfirm>
            <el-popconfirm
              v-if="canPermanentDelete"
              :title="`确认删除【${row.bookName}】账本吗？数据一旦删除，将不可恢复！`"
              @confirm="handleRemove(row)"
            >
              <template #reference>
                <el-button link type="danger">删除</el-button>
              </template>
            </el-popconfirm>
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
import { computed, onMounted, reactive, ref } from "vue";
import Refresh from "@iconify-icons/ep/refresh";
import {
  bookPutBackApi,
  BookQuery,
  BookVo,
  getFortuneBookPage,
  removeBookApi
} from "@/api/fortune/book";
import {
  getDefaultGroupId,
  getEnableGroupList,
  GroupVo
} from "@/api/fortune/group";
import { message } from "@/utils/message";
import { canGroupActorRole, isGroupOwnerRole } from "@/utils/fortunePerm";

const searchForm = reactive<BookQuery>({
  recycleBin: true
});
const groupOptions = ref<Array<GroupVo>>();
const defaultGroup = ref<number>();
const loading = ref<boolean>(false);
const dataList = ref<Array<BookVo>>();

const currentGroup = computed(() =>
  groupOptions.value?.find(g => g.groupId === searchForm.groupId)
);
const canRestore = computed(() =>
  canGroupActorRole(currentGroup.value?.roleType)
);
const canPermanentDelete = computed(() =>
  isGroupOwnerRole(currentGroup.value?.roleType)
);

const pagination = reactive({
  total: 0,
  pageSize: 10,
  pageSizes: [10, 20, 50, 100],
  currentPage: 1,
  background: true
});

const columns: TableColumnList = [
  {
    label: "账本名称",
    prop: "bookName",
    minWidth: 150,
    align: "left"
  },
  {
    label: "默认币种",
    prop: "defaultCurrency",
    minWidth: 150
  },
  {
    label: "排序",
    prop: "sort",
    minWidth: 150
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
    minWidth: 150
  }
];

onMounted(async () => {
  const [groupRes, defaultGroupId] = await Promise.all([
    getEnableGroupList(),
    getDefaultGroupId()
  ]);
  groupOptions.value = groupRes.data;
  if (groupRes.data.length === 0) {
    message("请先启用或创建分组");
    return;
  }
  defaultGroup.value = defaultGroupId.data
    ? defaultGroupId.data
    : groupOptions.value[0].groupId;
  searchForm.groupId = defaultGroup.value;
  await onSearch();
});

async function onSearch() {
  if (!searchForm.groupId) {
    dataList.value = [];
    pagination.total = 0;
    return;
  }
  try {
    loading.value = true;
    const accountRes = await getFortuneBookPage(searchForm);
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
  searchForm.bookName = null;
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

async function handlePutBack(row: BookVo) {
  await bookPutBackApi(row.bookId);
  await onSearch();
}

async function handleRemove(row: BookVo) {
  await removeBookApi(row.bookId);
  await onSearch();
}
</script>
