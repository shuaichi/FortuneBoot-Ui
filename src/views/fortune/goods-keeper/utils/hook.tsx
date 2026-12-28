import { computed, onMounted, reactive, ref } from "vue";
import { message } from "@/utils/message";
import type { PaginationProps } from "@pureadmin/table";
import {
  getFortuneGoodsKeeperPage,
  getGoodsKeeperBills,
  getGoodsKeeperStatistics,
  incrementGoodsKeeperUsageApi,
  type GoodsKeeperQuery,
  type goodsKeeperStatistics,
  type GoodsKeeperVo,
  removeGoodsKeeperApi
} from "@/api/fortune/goods-keeper";
import type { BillVo } from "@/api/fortune/bill";
import {
  getDefaultGroupId,
  getEnableGroupList,
  type GroupVo
} from "@/api/fortune/group";
import { type BookVo, getEnableBookList } from "@/api/fortune/book";
import { canGroupActorRole } from "@/utils/fortunePerm";
import { formatMoneyByCurrency } from "@/utils/currency";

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

  const currentBookCurrency = computed(() => {
    const currentBook = bookOptions.value?.find(
      book => book.bookId === searchForm.bookId
    );
    return currentBook?.defaultCurrency || "CNY";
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
    const ccy = currentBookCurrency.value;
    const stats = goodsKeeperStatistics.value;
    return `归物　|　总净成本：${formatMoneyByCurrency(
      stats?.allPrice ?? 0,
      ccy
    )}　|　总日均成本：${formatMoneyByCurrency(
      stats?.allDailyPrice ?? 0,
      ccy
    )}　|　在役净成本：${formatMoneyByCurrency(
      stats?.activePrice ?? 0,
      ccy
    )}　|　在役日均成本：${formatMoneyByCurrency(
      stats?.activeDailyPrice ?? 0,
      ccy
    )}`;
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

  // ===== 关联流水弹窗 =====
  const linkedBillsVisible = ref(false);
  const linkedBillsLoading = ref(false);
  const linkedBillsData = ref<Array<BillVo>>([]);
  const linkedBillsBookId = ref<number>();
  const linkedBillsKeeperId = ref<number>();
  const linkedBillsKeeperName = ref<string>("");
  const linkedBillsPagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    pageSizes: [10, 20, 50, 100],
    currentPage: 1,
    background: true
  });

  const billTypeLabel = (t?: number | string) => {
    if (t === 1 || t === "1") return "支出";
    if (t === 2 || t === "2") return "收入";
    if (t === 3 || t === "3") return "转账";
    return String(t ?? "-");
  };

  const formatLinkedAmount = (row: BillVo) => {
    const raw = Number(row.amount ?? 0);
    const signed = row.billType === 1 ? -Math.abs(raw) : Math.abs(raw);
    return formatMoneyByCurrency(
      signed,
      row.currencyCode || currentBookCurrency.value,
      {
        showPlus: row.billType === 2
      }
    );
  };

  const formatLinkedCategory = (row: BillVo) => {
    const list = row.categoryAmountPair;
    if (!Array.isArray(list) || list.length === 0) return "-";
    return list
      .map(c => c.categoryName)
      .filter(Boolean)
      .join("、");
  };

  const linkedBillsColumns: TableColumnList = [
    { label: "交易时间", prop: "tradeTime", minWidth: 165 },
    {
      label: "类型",
      prop: "billType",
      width: 90,
      cellRenderer: ({ row }) => {
        const color =
          row.billType === 2
            ? "var(--fortune-income-color)"
            : row.billType === 1
              ? "var(--fortune-expense-color)"
              : "var(--el-text-color-primary)";
        return (
          <span class="font-medium" style={{ color }}>
            {billTypeLabel(row.billType)}
          </span>
        );
      }
    },
    { label: "标题", prop: "title", minWidth: 150 },
    {
      label: "金额",
      prop: "amount",
      minWidth: 130,
      align: "right",
      headerAlign: "center",
      cellRenderer: ({ row }) => {
        const color =
          row.billType === 2
            ? "var(--fortune-income-color)"
            : row.billType === 1
              ? "var(--fortune-expense-color)"
              : "var(--el-text-color-primary)";
        return (
          <span class="font-mono font-medium" style={{ color }}>
            {formatLinkedAmount(row)}
          </span>
        );
      }
    },
    {
      label: "确认状态",
      prop: "confirm",
      width: 120,
      cellRenderer: ({ row }) =>
        row.confirm ? "已确认（计入）" : "未确认（不计入）"
    },
    {
      label: "分类",
      prop: "categoryAmountPair",
      minWidth: 140,
      cellRenderer: ({ row }) => formatLinkedCategory(row)
    },
    { label: "账户", prop: "accountName", minWidth: 120 },
    { label: "备注", prop: "remark", minWidth: 160 }
  ];

  async function loadLinkedBills(page = 1) {
    if (!linkedBillsBookId.value || !linkedBillsKeeperId.value) return;
    linkedBillsLoading.value = true;
    try {
      const res = await getGoodsKeeperBills(
        linkedBillsBookId.value,
        linkedBillsKeeperId.value,
        {
          pageNum: page,
          pageSize: linkedBillsPagination.pageSize,
          bookId: linkedBillsBookId.value
        }
      );
      linkedBillsData.value = res.data.rows ?? [];
      linkedBillsPagination.total = res.data.total ?? 0;
      linkedBillsPagination.currentPage = page;
    } finally {
      linkedBillsLoading.value = false;
    }
  }

  async function openLinkedBills(row: GoodsKeeperVo) {
    linkedBillsBookId.value = row.bookId;
    linkedBillsKeeperId.value = row.goodsKeeperId;
    linkedBillsKeeperName.value = row.goodsName || "";
    linkedBillsVisible.value = true;
    await loadLinkedBills(1);
  }

  function closeLinkedBills() {
    linkedBillsVisible.value = false;
    linkedBillsData.value = [];
    linkedBillsKeeperName.value = "";
    linkedBillsPagination.currentPage = 1;
    linkedBillsPagination.total = 0;
  }

  async function handleLinkedBillsSizeChange(pageSize: number) {
    linkedBillsPagination.pageSize = pageSize;
    await loadLinkedBills(1);
  }

  async function handleLinkedBillsCurrentChange(currentPage: number) {
    await loadLinkedBills(currentPage);
  }

  const columns: TableColumnList = [
    {
      label: "物品",
      prop: "goodsName",
      width: 150,
      align: "left"
    },
    {
      label: "日均/次均成本",
      prop: "dailyAverageCost",
      minWidth: 125,
      cellRenderer: ({ row }) =>
        formatMoneyByCurrency(
          row.dailyAverageCost ?? 0,
          currentBookCurrency.value
        )
    },
    {
      label: "综合净成本",
      prop: "netTotalCost",
      minWidth: 120,
      cellRenderer: ({ row }) =>
        formatMoneyByCurrency(
          row.netTotalCost ?? row.price ?? 0,
          currentBookCurrency.value
        )
    },
    {
      label: "购入原价",
      prop: "price",
      minWidth: 110,
      cellRenderer: ({ row }) =>
        formatMoneyByCurrency(row.price ?? 0, currentBookCurrency.value)
    },
    {
      label: "关联净投入",
      prop: "accumulatedCost",
      minWidth: 120,
      cellRenderer: ({ row }) => {
        const acc = Number(row.accumulatedCost ?? 0);
        return formatMoneyByCurrency(acc, currentBookCurrency.value, {
          showPlus: acc > 0
        });
      }
    },
    {
      label: "持有时间（天）",
      prop: "holdingTime",
      minWidth: 130
    },
    {
      label: "购买日期",
      prop: "purchaseDate",
      minWidth: 110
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
      minWidth: 110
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
      minWidth: 110
    },
    {
      label: "出售价格",
      prop: "soldPrice",
      minWidth: 110,
      cellRenderer: ({ row }) =>
        row.soldPrice == null
          ? "-"
          : formatMoneyByCurrency(row.soldPrice, currentBookCurrency.value)
    },
    {
      label: "备注",
      prop: "remark",
      minWidth: 200
    },
    {
      label: "操作",
      fixed: "right",
      width: 210,
      slot: "operation"
    }
  ];

  return {
    loading,
    groupOptions,
    bookOptions,
    currentBookCurrency,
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
    handleCurrentChange,
    linkedBillsVisible,
    linkedBillsLoading,
    linkedBillsData,
    linkedBillsKeeperName,
    linkedBillsPagination,
    linkedBillsColumns,
    openLinkedBills,
    closeLinkedBills,
    handleLinkedBillsSizeChange,
    handleLinkedBillsCurrentChange
  };
}
