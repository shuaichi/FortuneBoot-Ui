<template>
  <div>
    <el-form
      ref="formRef"
      :inline="true"
      :model="searchForm"
      class="search-form bg-bg_color w-[99/100] pl-8 pr-8 pt-[12px] fortune-grid-form"
    >
      <!-- 账本表单内容 -->
      <el-form-item v-show="isVisible(0)" label="所属分组：" prop="groupId">
        <el-select v-model="groupId" placeholder="请选择分组" filterable>
          <el-option
            v-for="item in groupOptions"
            :key="item.groupId"
            :label="item.groupName"
            :value="item.groupId"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(1)" label="所属账本：" prop="bookId">
        <el-select
          v-model="searchForm.bookId"
          placeholder="请选择账本"
          filterable
        >
          <el-option
            v-for="item in bookOptions"
            :key="item.bookId"
            :label="item.bookName"
            :value="item.bookId"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(2)" label="名称：" prop="payeeName">
        <el-input
          v-model="searchForm.payeeName"
          placeholder="请输入交易对象名称"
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
        <el-button
          v-show="width <= 1280"
          type="text"
          @click="expanded = !expanded"
        >
          {{ expanded ? "收起" : "展开" }}
        </el-button>
      </el-form-item>
    </el-form>
    <PureTableBar title="交易对象回收站" :columns="columns" @refresh="onSearch">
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
            <template v-if="canManageRecycle">
              <el-popconfirm
                :title="`确认恢复【${row.payeeName}】交易对象吗？`"
                @confirm="handlePutBack(row)"
              >
                <template #reference>
                  <el-button link type="primary">恢复</el-button>
                </template>
              </el-popconfirm>
              <el-popconfirm
                :title="`确认删除【${row.payeeName}】交易对象吗？数据一旦删除，将不可恢复！`"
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
import {
  computed,
  h,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch
} from "vue";
import Refresh from "@iconify-icons/ep/refresh";
import { IconifyIconOnline } from "@/components/ReIcon";
import {
  getPayeePageApi,
  payeePutBackApi,
  PayeeQuery,
  payeeRemoveApi,
  PayeeVo
} from "@/api/fortune/payee";
import {
  getDefaultGroupId,
  getEnableGroupList,
  GroupVo
} from "@/api/fortune/group";
import { message } from "@/utils/message";
import { BookVo, getEnableBookList } from "@/api/fortune/book";
import { useResponsiveForm } from "@/views/fortune/hooks/useResponsiveForm";
import { canGroupActorRole } from "@/utils/fortunePerm";

const groupId = ref<number>();
const defaultGroup = ref<number>();
const defaultBook = ref<number>();
const searchForm = reactive<PayeeQuery>({
  recycleBin: true
});
const groupOptions = ref<Array<GroupVo>>();
const bookOptions = ref<Array<BookVo>>();
const loading = ref(false);
const dataList = ref<PayeeVo[]>([]);

const pagination = reactive({
  total: 0,
  pageSize: 10,
  pageSizes: [10, 20, 50, 100],
  currentPage: 1,
  background: true
});

const columns: TableColumnList = [
  {
    label: "交易对象名称",
    prop: "payeeName",
    minWidth: 200,
    align: "left",
    cellRenderer: ({ row }) =>
      h("div", { class: "flex items-center whitespace-nowrap" }, [
        h(IconifyIconOnline, {
          icon: row.icon || "ep:shop",
          class: "mr-1 shrink-0"
        }),
        h(
          "span",
          { class: "min-w-0 truncate", title: row.payeeName },
          row.payeeName
        )
      ])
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
    width: 200
  }
];

const canManageRecycle = computed(() => {
  const currentGroup = groupOptions.value?.find(
    group => group.groupId === groupId.value
  );
  return canGroupActorRole(currentGroup?.roleType);
});

function resolveValidBookId(books: BookVo[], targetGroupId?: number) {
  const candidate = groupOptions.value?.find(
    group => group.groupId === targetGroupId
  )?.defaultBookId;
  return books.some(b => b.bookId === candidate) ? candidate : books[0]?.bookId;
}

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
  groupId.value = defaultGroup.value;
});

watch(
  () => groupId.value,
  async val => {
    if (!val) {
      bookOptions.value = [];
      searchForm.bookId = undefined;
      dataList.value = [];
      pagination.total = 0;
      return;
    }
    const bookRes = await getEnableBookList(val);
    bookOptions.value = bookRes.data ?? [];
    if (bookOptions.value.length === 0) {
      searchForm.bookId = undefined;
      dataList.value = [];
      pagination.total = 0;
      message("请先启用或创建账本");
      return;
    }
    const resolvedBookId = resolveValidBookId(bookOptions.value, val);
    if (val === defaultGroup.value && !defaultBook.value) {
      defaultBook.value = resolvedBookId;
    }
    if (searchForm.bookId === resolvedBookId) {
      await onSearch();
    } else {
      searchForm.bookId = resolvedBookId;
    }
  }
);
watch(
  () => searchForm.bookId,
  async () => {
    await onSearch();
  }
);

async function onSearch() {
  if (!searchForm.bookId) {
    dataList.value = [];
    pagination.total = 0;
    return;
  }
  try {
    loading.value = true;
    const categoryRes = await getPayeePageApi(searchForm);
    dataList.value = categoryRes.data.rows;
    pagination.total = categoryRes.data.total;
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "查询失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}

async function resetForm() {
  groupId.value = defaultGroup.value;
  searchForm.bookId = defaultBook.value;
  searchForm.payeeName = null;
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

async function handlePutBack(row: PayeeVo) {
  await payeePutBackApi(row.bookId, row.payeeId);
  await onSearch();
}

async function handleRemove(row: PayeeVo) {
  await payeeRemoveApi(row.bookId, row.payeeId);
  await onSearch();
}
</script>
