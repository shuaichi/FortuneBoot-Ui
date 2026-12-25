import { computed, onMounted, reactive, ref } from "vue";
import { message } from "@/utils/message";
import { ElMessageBox } from "element-plus";
import { usePublicHooks } from "@/views/system/hooks";
import {
  type BookQuery,
  type BookVo,
  getFortuneBookPage,
  enableBookApi,
  disableBookApi,
  bookMove2RecycleBinApi,
  setDefaultBookApi
} from "@/api/fortune/book";
import {
  getDefaultGroupId,
  getEnableGroupList,
  type GroupVo
} from "@/api/fortune/group";
import { canGroupActorRole, isGroupOwnerRole } from "@/utils/fortunePerm";

export type BookRowVo = BookVo & {
  groupName?: string;
  groupRoleType?: string | number;
};

export function useHook() {
  const { tagStyle } = usePublicHooks();
  const loading = ref(true);
  const dataList = ref<BookRowVo[]>([]);
  const groupList = ref<GroupVo[]>([]);
  const searchForm = reactive<BookQuery>({});
  const defaultBookId = ref<number>();
  const pagination = reactive({
    total: 0,
    pageSize: 10,
    pageSizes: [10, 20, 50, 100],
    currentPage: 1,
    background: true
  });

  const canCurrentGroupActor = computed(() => {
    const currentGroup = groupList.value.find(
      g => g.groupId === searchForm.groupId
    );
    return canGroupActorRole(currentGroup?.roleType);
  });

  const columns: TableColumnList = [
    {
      label: "账本名称",
      prop: "bookName",
      width: 200,
      align: "left"
    },
    {
      label: "所属分组",
      prop: "groupName",
      width: 150
    },
    {
      label: "默认币种",
      prop: "defaultCurrency",
      width: 120
    },
    {
      label: "默认支出账户",
      prop: "defaultExpenseAccountName",
      width: 150
    },
    {
      label: "默认收入账户",
      prop: "defaultIncomeAccountName",
      width: 150
    },
    {
      label: "默认转出账户",
      prop: "defaultTransferOutAccountName",
      width: 150
    },
    {
      label: "默认转入账户",
      prop: "defaultTransferInAccountName",
      width: 150
    },
    {
      label: "排序",
      prop: "sort",
      width: 100
    },
    {
      label: "启用状态",
      prop: "enable",
      minWidth: 100,
      cellRenderer: ({ row, props }) => {
        const canToggle = isGroupOwnerRole(row.groupRoleType);
        return (
          <el-tag
            size={props.size}
            style={tagStyle.value(row.enable ? 1 : 0)}
            onClick={canToggle ? () => handleStatusClick(row) : undefined}
            class={canToggle ? "cursor-pointer" : ""}
          >
            {row.enable ? "启用" : "停用"}
          </el-tag>
        );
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
      width: 220
    }
  ];

  onMounted(async () => {
    const [groupRes, defaultGroupRes] = await Promise.all([
      getEnableGroupList(),
      getDefaultGroupId()
    ]);
    groupList.value = groupRes.data ?? [];
    if (groupList.value.length === 0) {
      message("请先启用或创建分组");
      loading.value = false;
      return;
    }
    searchForm.recycleBin = false;
    searchForm.groupId = defaultGroupRes.data || groupList.value[0]?.groupId;
    await onSearch();
  });

  async function setDefault(row: BookVo) {
    await setDefaultBookApi(row.bookId);
    await onSearch();
  }

  async function onSearch() {
    if (!searchForm.groupId) {
      dataList.value = [];
      pagination.total = 0;
      return;
    }
    try {
      loading.value = true;
      const [{ data }, group] = await Promise.all([
        getFortuneBookPage(searchForm),
        getEnableGroupList()
      ]);
      groupList.value = group.data ?? [];
      if (groupList.value.length === 0) {
        message("请先启用或创建分组");
      }
      dataList.value = data.rows.map(item => {
        const matchedGroup = groupList.value.find(
          g => g.groupId === item.groupId
        );
        return {
          ...item,
          groupName: matchedGroup?.groupName,
          groupRoleType: matchedGroup?.roleType
        };
      });
      defaultBookId.value = groupList.value.find(
        g => g.groupId === searchForm.groupId
      )?.defaultBookId;
      pagination.total = data.total;
    } catch (e: unknown) {
      if (e instanceof Error) {
        message(e.message || "查询失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  async function handleRecycleBin(row: BookVo) {
    try {
      loading.value = true;
      await bookMove2RecycleBinApi(row.bookId);
      message(`已将【${row.bookName}】账本移入回收站`, { type: "success" });
      await onSearch();
    } catch (e: unknown) {
      if (e instanceof Error) {
        message(e.message || "删除失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  async function handleStatusClick(row: BookRowVo) {
    if (!isGroupOwnerRole(row.groupRoleType)) {
      return;
    }
    try {
      const action = row.enable ? "停用" : "启用";
      await ElMessageBox.confirm(
        `确认${action}【${row.bookName}】账本吗？`,
        `${action}确认`,
        {
          confirmButtonText: "确定",
          cancelButtonText: "取消",
          type: "warning"
        }
      );

      if (row.enable) {
        await disableBookApi(row.bookId);
      } else {
        await enableBookApi(row.bookId);
      }
      message(`${action}成功`, { type: "success" });
      await onSearch();
    } catch {
      // 用户取消操作
    }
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

  async function resetForm() {
    searchForm.bookName = null;
    searchForm.enable = null;
    const res = await getEnableGroupList();
    groupList.value = res.data ?? [];
    if (groupList.value.length === 0) {
      message("请先启用或创建分组");
      return;
    }
    searchForm.groupId = groupList.value[0].groupId;
    await onSearch();
  }

  return {
    searchFormParams: searchForm,
    resetForm,
    loading,
    columns,
    dataList,
    canCurrentGroupActor,
    pagination,
    tagStyle,
    defaultBookId,
    setDefault,
    onSearch,
    handleRecycleBin,
    handleSizeChange,
    handleCurrentChange
  };
}
