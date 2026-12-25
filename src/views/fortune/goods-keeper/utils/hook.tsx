import { computed, onMounted, reactive, ref } from "vue";
import { message } from "@/utils/message";
import type { PaginationProps } from "@pureadmin/table";
import {
  getFortuneGoodsKeeperPage,
  getGoodsKeeperStatistics,
  incrementGoodsKeeperUsageApi,
  type GoodsKeeperQuery,
  type goodsKeeperStatistics,
  type GoodsKeeperVo,
  removeGoodsKeeperApi
} from "@/api/fortune/goods-keeper";
import {
  getDefaultGroupId,
  getEnableGroupList,
  type GroupVo
} from "@/api/fortune/group";
import { type BookVo, getEnableBookList } from "@/api/fortune/book";
import { canGroupActorRole } from "@/utils/fortunePerm";

export function useHook() {
  const loading = ref(true);
  const dataList = ref<GoodsKeeperVo[]>([]);

  // 状态控制
  const defaultGroupId = ref<number>();
  const groupOptions = ref<Array<GroupVo>>();
  const bookOptions = ref<Array<BookVo>>();

  const opType = ref<"add" | "modify">("add");
  const opRow = ref<GoodsKeeperVo>();
  const formVisible = ref<boolean>(false);

  const goodsKeeperStatistics = ref<goodsKeeperStatistics>();

  const searchForm = reactive<GoodsKeeperQuery>({});

  const canCurrentGroupActor = computed(() => {
    const currentGroup = groupOptions.value?.find(
      group => group.groupId === searchForm.groupId
    );
    return canGroupActorRole(currentGroup?.roleType);
  });

  onMounted(async () => {
    const [groupRes, defaultGroupRes] = await Promise.all([
      getEnableGroupList(),
      getDefaultGroupId()
    ]);
    if (groupRes.data.length === 0) {
      message("请先启用或创建分组");
      loading.value = false;
      return;
    }
    groupOptions.value = groupRes.data;
    searchForm.groupId = defaultGroupRes.data || groupRes.data[0]?.groupId;
    const booksRes = await getEnableBookList(searchForm.groupId);
    bookOptions.value = booksRes.data ?? [];
    const defaultBookId = groupOptions.value.find(
      group => group.groupId === searchForm.groupId
    )?.defaultBookId;
    searchForm.bookId = bookOptions.value.some(b => b.bookId === defaultBookId)
      ? defaultBookId
      : bookOptions.value[0]?.bookId;
    if (searchForm.bookId) {
      await onSearch();
    } else {
      loading.value = false;
    }
  });

  const tableTitle = computed(() => {
    return `归物　|　总资产：${
      goodsKeeperStatistics.value?.allPrice ?? 0
    }元　|　总日均成本：${
      goodsKeeperStatistics.value?.allDailyPrice ?? 0
    }元　|　在役资产：${
      goodsKeeperStatistics.value?.activePrice ?? 0
    }元　|　在役日均成本：${
      goodsKeeperStatistics.value?.activeDailyPrice ?? 0
    }元`;
  });

  async function onSearch() {
    if (!searchForm.bookId) {
      dataList.value = [];
      pagination.total = 0;
      return;
    }
    loading.value = true;
    try {
      const res = await getFortuneGoodsKeeperPage(searchForm);
      dataList.value = res.data.rows;
      pagination.total = res.data.total;
      const statistics = await getGoodsKeeperStatistics(searchForm.bookId);
      goodsKeeperStatistics.value = statistics.data;
    } finally {
      loading.value = false;
    }
  }

  function resetForm() {
    searchForm.goodsName = "";
  }

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    pageSizes: [10, 20, 50, 100],
    currentPage: 1,
    background: true
  });

  async function handleIncrementUsageApi(row: GoodsKeeperVo) {
    try {
      loading.value = true;
      const res = await incrementGoodsKeeperUsageApi(
        row.bookId,
        row.goodsKeeperId
      );
      row.usageNum = res.data.usageNum;
      row.dailyAverageCost = res.data.dailyAverageCost;
      const statistics = await getGoodsKeeperStatistics(row.bookId);
      goodsKeeperStatistics.value = statistics.data;
      message(`【${row.goodsName}】使用次数已 +1`, { type: "success" });
    } catch (e) {
      if (e instanceof Error) {
        message(e.message || "增加使用次数失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  async function handleRemoveGoodsKeeperApi(row: GoodsKeeperVo) {
    try {
      loading.value = true;
      await removeGoodsKeeperApi(row.bookId, row.goodsKeeperId);
      message(`您删除了物品名称为${row.goodsName}的这条数据`, { type: "info" });
      await onSearch();
    } catch (e) {
      if (e instanceof Error) {
        message(e.message || "删除失败", { type: "error" });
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

  async function openFormDialog(type: "add" | "modify", row?: GoodsKeeperVo) {
    try {
      opType.value = type;
      opRow.value = row;
      formVisible.value = true;
    } catch (e: any) {
      console.error(e);
      message(e?.message || "操作失败", { type: "error" });
    }
  }

  const columns: TableColumnList = [
    {
      label: "物品",
      prop: "goodsName",
      width: 150,
      align: "left"
    },
    {
      label: "日均成本",
      prop: "dailyAverageCost",
      width: 100
    },
    {
      label: "价格",
      prop: "price",
      minWidth: 100
    },
    {
      label: "持有时间（天）",
      prop: "holdingTime",
      minWidth: 140
    },
    {
      label: "购买日期",
      prop: "purchaseDate",
      minWidth: 100
    },
    {
      label: "分类",
      prop: "categoryName",
      minWidth: 100
    },
    {
      label: "标签",
      prop: "tagName",
      minWidth: 100
    },
    {
      label: "保修日期",
      prop: "warrantyDate",
      minWidth: 100
    },
    {
      label: "是否过保",
      prop: "isOverWarranty",
      minWidth: 100
    },
    {
      label: "是否按次使用",
      prop: "useByTimesDesc",
      minWidth: 120
    },
    {
      label: "使用次数",
      prop: "usageNum",
      minWidth: 100
    },
    {
      label: "状态",
      prop: "statusDesc",
      minWidth: 100
    },
    {
      label: "退役日期",
      prop: "retiredDate",
      minWidth: 100
    },
    {
      label: "出售价格",
      prop: "soldPrice",
      minWidth: 100
    },
    {
      label: "备注",
      prop: "remark",
      minWidth: 200
    },
    {
      label: "操作",
      fixed: "right",
      width: 160,
      slot: "operation"
    }
  ];

  return {
    loading,
    groupOptions,
    bookOptions,
    columns,
    dataList,
    defaultGroupId,
    canCurrentGroupActor,
    pagination,
    searchForm,
    formVisible,
    opRow,
    opType,
    tableTitle,
    onSearch,
    openFormDialog,
    resetForm,
    handleIncrementUsageApi,
    handleRemoveGoodsKeeperApi,
    handleSizeChange,
    handleCurrentChange
  };
}
