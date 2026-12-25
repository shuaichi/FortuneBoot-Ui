import { reactive, ref } from "vue";
import { message } from "@/utils/message";
import { ElMessageBox } from "element-plus";
import { usePublicHooks } from "@/views/system/hooks";
import {
  categoryDisableApi,
  categoryEnableApi,
  getCategoryPageApi,
  moveCategory2RecycleBinApi,
  type CategoryQuery,
  type CategoryVo
} from "@/api/fortune/category";
import type { PaginationProps } from "@pureadmin/table";
import { getBookById } from "@/api/fortune/book";
import { getGroupByIdApi } from "@/api/fortune/group";
import { canGroupActorRole } from "@/utils/fortunePerm";
import { IconifyIconOnline } from "@/components/ReIcon";

const { tagStyle } = usePublicHooks();

export function useHook() {
  const loading = ref(true);
  const canEdit = ref(true);
  const title = ref<string>(null);
  const dataList = ref([]);
  const searchForm = reactive<CategoryQuery>({});
  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    pageSizes: [10, 20, 50, 100],
    currentPage: 1,
    background: true
  });

  function resetForm() {
    searchForm.categoryName = null;
    onSearch();
  }

  async function onSearch() {
    if (!searchForm.bookId || searchForm.bookId <= 0) {
      dataList.value = [];
      pagination.total = 0;
      return;
    }
    try {
      const [data, book] = await Promise.all([
        getCategoryPageApi(searchForm),
        getBookById(searchForm.bookId)
      ]);
      dataList.value = data.data.rows;
      title.value = book.data.bookName;
      pagination.total = data.data.total;
      if (book.data?.groupId) {
        const groupRes = await getGroupByIdApi(book.data.groupId).catch(
          () => null
        );
        canEdit.value = canGroupActorRole(groupRes?.data?.roleType);
      }
    } catch (e: unknown) {
      if (e instanceof Error) {
        message(e.message || "查询失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  async function handleSizeChange(pageSize: number) {
    pagination.pageSize = pageSize;
    searchForm.pageSize = pageSize;
    await onSearch();
  }

  async function handleCurrentChange(currentPage: number) {
    pagination.currentPage = currentPage;
    searchForm.pageNum = currentPage;
    await onSearch();
  }

  async function handleStatusClick(row: CategoryVo) {
    if (!canEdit.value) return;
    try {
      const action = row.enable ? "停用" : "启用";
      await ElMessageBox.confirm(
        `确认${action}【${row.categoryName}】吗？`,
        `${action}确认`,
        {
          confirmButtonText: "确定",
          cancelButtonText: "取消",
          type: "warning"
        }
      );
      if (row.enable) {
        await categoryDisableApi(row.bookId, row.categoryId);
      } else {
        await categoryEnableApi(row.bookId, row.categoryId);
      }
      message(`${action}成功`, { type: "success" });
      await onSearch();
    } catch {
      console.log("操作取消");
    }
  }

  async function handleMove2RecycleBin(row: CategoryVo) {
    try {
      loading.value = true;
      await moveCategory2RecycleBinApi(row.bookId, row.categoryId);
      message(`已将【${row.categoryName}】移入回收站`, { type: "success" });
      await onSearch();
    } catch (e: unknown) {
      if (e instanceof Error) {
        message(e.message || "移入回收站失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }
  /** 分类默认图标（用户未自定义图标时的回退） */
  const defaultIcon = "ep:menu";

  const columns: TableColumnList = [
    {
      label: "分类名称",
      prop: "categoryName",
      minWidth: 200,
      align: "left",
      cellRenderer: ({ row }) => (
        <div class="flex items-center whitespace-nowrap">
          <IconifyIconOnline
            icon={row.icon || defaultIcon}
            class="mr-1 shrink-0"
          />
          <span class="min-w-0 truncate" title={row.categoryName}>
            {row.categoryName}
          </span>
        </div>
      )
    },
    {
      label: "启用状态",
      prop: "enable",
      width: 200,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          style={tagStyle.value(row.enable ? 1 : 0)}
          onClick={canEdit.value ? () => handleStatusClick(row) : undefined}
          class={canEdit.value ? "cursor-pointer" : ""}
        >
          {row.enable ? "启用" : "停用"}
        </el-tag>
      )
    },
    {
      label: "顺序",
      prop: "sort",
      width: 200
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

  return {
    searchForm,
    loading,
    canEdit,
    title,
    columns,
    dataList,
    pagination,
    resetForm,
    onSearch,
    handleMove2RecycleBin,
    handleSizeChange,
    handleCurrentChange
  };
}
