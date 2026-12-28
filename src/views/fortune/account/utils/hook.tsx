import { onMounted, reactive, ref } from "vue";
import { message } from "@/utils/message";
import { ElMessageBox } from "element-plus";
import { usePublicHooks } from "@/views/system/hooks";
import {
  type AccountQuery,
  type AccountVo,
  getFortuneAccountPage,
  enableAccountApi,
  disableAccountApi,
  moveAccount2RecycleBinApi,
  canIncomeApi,
  cannotIncomeApi,
  cannotTransferOutApi,
  canTransferOutApi,
  canExpenseApi,
  cannotExpenseApi,
  canTransferInApi,
  cannotTransferInApi,
  includeAccountApi,
  excludeAccountApi
} from "@/api/fortune/account";
import {
  getCurrencyTemplate,
  getDefaultGroupId,
  getEnableGroupList,
  type GroupVo
} from "@/api/fortune/group";
import dayjs from "dayjs";
import { useRouter } from "vue-router";
import { getCurrencySymbol } from "@/utils/currency";
import { getAccountIcon } from "@/utils/accountIcon";
import { IconifyIconOnline } from "@/components/ReIcon";

export function useHook() {
  const { tagStyle } = usePublicHooks();
  const router = useRouter();

  const loading = ref(false);
  const dataList = ref<AccountVo[]>([]);
  const searchForm = reactive<AccountQuery>({});
  const currentRow = ref<AccountVo>();

  const opType = ref<"add" | "edit">("add");
  const adjustVisible = ref<boolean>(false);
  const modalVisible = ref<boolean>(false);

  const currencyTemplateOptions = ref();
  const groupOptions = ref<Array<GroupVo>>();

  const pagination = reactive({
    total: 0,
    pageSize: 10,
    pageSizes: [10, 20, 50, 100],
    currentPage: 1,
    background: true
  });

  /**
   * 【工程约束 / 防误报】
   * `accountTypeOptions` 供 `account-form.vue` 新增/编辑账户下拉复用，因此仅保留可手工创建的 1~4 类账户，
   * 避免前端暴露 AccountType=5（固定存款系统托管总账）手工创建入口；表格展示使用包含 5 的 `allAccountTypeOptions`。
   */
  const accountTypeOptions = [
    { value: 1, label: "活期" },
    { value: 2, label: "信用" },
    { value: 3, label: "资产" },
    { value: 4, label: "贷款" }
  ];

  const allAccountTypeOptions = [
    ...accountTypeOptions,
    { value: 5, label: "固定存款" }
  ];

  function isManagedDepositGl(row?: AccountVo | null): boolean {
    return Number(row?.accountType) === 5;
  }

  function notifyManagedDepositReadonly() {
    message(
      "固定存款总账账户由系统自动托管，不支持手动修改状态或余额，请前往「存单管理」操作",
      { type: "warning" }
    );
  }

  const columns: TableColumnList = [
    {
      label: "账户名称",
      prop: "accountName",
      minWidth: 210,
      align: "left",
      cellRenderer: ({ row }) => {
        const icon = getAccountIcon(row);
        return (
          <div class="flex items-center gap-1.5 whitespace-nowrap">
            {icon ? <IconifyIconOnline icon={icon} class="shrink-0" /> : null}
            <span class="min-w-0 truncate" title={row.accountName}>
              {row.accountName}
            </span>
            {isManagedDepositGl(row) ? (
              <el-tag size="small" type="warning" effect="plain">
                系统托管总账
              </el-tag>
            ) : null}
          </div>
        );
      }
    },
    {
      label: "账户类型",
      prop: "accountType",
      width: 100,
      formatter: ({ accountType }) =>
        allAccountTypeOptions.find(t => t.value === accountType)?.label ?? "-"
    },
    {
      label: "币种",
      prop: "currencyCode",
      width: 80
    },
    {
      label: "余额",
      prop: "balance",
      width: 150,
      formatter: ({ balance, currencyCode }) => {
        if (balance == null) {
          return "-";
        }
        const formattedAmount = Number(balance)
          .toFixed(2)
          .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        const symbol = getCurrencySymbol(currencyCode);
        if (symbol && symbol !== currencyCode) {
          return `${symbol}${formattedAmount}`;
        } else if (currencyCode) {
          return `${currencyCode} ${formattedAmount}`;
        } else {
          return formattedAmount;
        }
      }
    },
    {
      label: "额度",
      prop: "creditLimit",
      width: 120,
      formatter: ({ creditLimit, currencyCode }) => {
        if (!creditLimit) {
          return "-";
        }
        const formattedAmount = creditLimit
          .toString()
          .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        const symbol = getCurrencySymbol(currencyCode);
        if (symbol && symbol !== currencyCode) {
          return `${symbol}${formattedAmount}`;
        } else if (currencyCode) {
          return `${currencyCode} ${formattedAmount}`;
        } else {
          return formattedAmount;
        }
      },
      hide: true
    },
    {
      label: "利率",
      prop: "apr",
      width: 80,
      formatter: ({ apr }) => (apr ? `${apr}%` : "-"),
      hide: true
    },
    {
      label: "账单日",
      width: 100,
      prop: "billDay",
      formatter: ({ billDay }) =>
        billDay ? dayjs(billDay).format("YYYY-MM-DD") : null,
      hide: true
    },
    {
      label: "还款日",
      width: 100,
      prop: "repayDay",
      formatter: ({ repayDay }) =>
        repayDay ? dayjs(repayDay).format("YYYY-MM-DD") : null,
      hide: true
    },
    {
      label: "支出状态",
      prop: "canExpense",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          style={tagStyle.value(row.canExpense ? 1 : 0)}
          onClick={() => handleCanExpenseClick(row)}
          class={
            isManagedDepositGl(row) ? "cursor-not-allowed" : "cursor-pointer"
          }
        >
          {row.canExpense ? "可支出" : "不可支出"}
        </el-tag>
      )
    },
    {
      label: "收入状态",
      prop: "canIncome",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          style={tagStyle.value(row.canIncome ? 1 : 0)}
          onClick={() => handleCanIncomeClick(row)}
          class={
            isManagedDepositGl(row) ? "cursor-not-allowed" : "cursor-pointer"
          }
        >
          {row.canIncome ? "可收入" : "不可收入"}
        </el-tag>
      )
    },
    {
      label: "转出状态",
      prop: "canTransferOut",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          style={tagStyle.value(row.canTransferOut ? 1 : 0)}
          onClick={() => handleCanTransferOutClick(row)}
          class={
            isManagedDepositGl(row) ? "cursor-not-allowed" : "cursor-pointer"
          }
        >
          {row.canTransferOut ? "可转出" : "不可转出"}
        </el-tag>
      )
    },
    {
      label: "转入状态",
      prop: "canTransferIn",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          style={tagStyle.value(row.canTransferIn ? 1 : 0)}
          onClick={() => handleCanTransferInClick(row)}
          class={
            isManagedDepositGl(row) ? "cursor-not-allowed" : "cursor-pointer"
          }
        >
          {row.canTransferIn ? "可转入" : "不可转入"}
        </el-tag>
      )
    },
    {
      label: "计入总资产",
      prop: "include",
      width: 120,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          style={tagStyle.value(row.include ? 1 : 0)}
          onClick={() => handleIncludeClick(row)}
          class={
            isManagedDepositGl(row) ? "cursor-not-allowed" : "cursor-pointer"
          }
        >
          {row.include ? "计入总资产" : "不计入总资产"}
        </el-tag>
      )
    },
    {
      label: "启用状态",
      prop: "enable",
      width: 100,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          style={tagStyle.value(row.enable ? 1 : 0)}
          onClick={() => handleStatusClick(row)}
          class={
            isManagedDepositGl(row) ? "cursor-not-allowed" : "cursor-pointer"
          }
        >
          {row.enable ? "启用" : "停用"}
        </el-tag>
      )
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
      width: 250
    }
  ];

  onMounted(async () => {
    const [groupRes, defaultGroupRes] = await Promise.all([
      getEnableGroupList(),
      getDefaultGroupId()
    ]);
    groupOptions.value = groupRes.data ?? [];
    if (groupOptions.value.length === 0) {
      message("请先启用或创建分组");
    }
    searchForm.groupId = groupOptions.value.some(
      g => g.groupId === defaultGroupRes.data
    )
      ? defaultGroupRes.data
      : groupOptions.value[0]?.groupId;
    searchForm.recycleBin = false;
    searchForm.accountType = 1;
    const currency = await getCurrencyTemplate();
    currencyTemplateOptions.value = currency.data;
    if (searchForm.groupId) {
      await onSearch();
    }
  });

  async function onSearch(barRef?: any) {
    if (!searchForm.groupId) {
      dataList.value = [];
      pagination.total = 0;
      return;
    }
    try {
      loading.value = true;
      hideColumn(barRef);
      const data = await getFortuneAccountPage(searchForm);
      dataList.value = data.data.rows;
      pagination.total = data.data.total;
    } catch (e: unknown) {
      if (e instanceof Error) {
        message(e.message || "查询失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  function hideColumn(barRef?: any) {
    const type = searchForm.accountType;
    barRef?.handleCheckColumnListChange(type === 4, "利率");
    barRef?.handleCheckColumnListChange(type === 4 || type === 2, "额度");
    barRef?.handleCheckColumnListChange(type === 2, "账单日");
    barRef?.handleCheckColumnListChange(type === 4 || type === 2, "还款日");
  }

  async function handleCanExpenseClick(row: AccountVo) {
    if (isManagedDepositGl(row)) {
      notifyManagedDepositReadonly();
      return;
    }
    try {
      const action = row.canExpense ? "不可支出" : "可支出";
      await ElMessageBox.confirm(
        `确认${action}【${row.accountName}】账户吗？`,
        `${action}确认`,
        {
          confirmButtonText: "确定",
          cancelButtonText: "取消",
          type: "warning"
        }
      );
      if (row.canExpense) {
        await cannotExpenseApi(row.groupId, row.accountId);
      } else {
        await canExpenseApi(row.groupId, row.accountId);
      }
      message(`${action}成功`, { type: "success" });
      await onSearch();
    } catch (error) {
      console.log("操作取消", error);
    }
  }

  async function handleCanIncomeClick(row: AccountVo) {
    if (isManagedDepositGl(row)) {
      notifyManagedDepositReadonly();
      return;
    }
    try {
      const action = row.canIncome ? "不可收入" : "可收入";
      await ElMessageBox.confirm(
        `确认${action}【${row.accountName}】账户吗？`,
        `${action}确认`,
        {
          confirmButtonText: "确定",
          cancelButtonText: "取消",
          type: "warning"
        }
      );
      if (row.canIncome) {
        await cannotIncomeApi(row.groupId, row.accountId);
      } else {
        await canIncomeApi(row.groupId, row.accountId);
      }
      message(`${action}成功`, { type: "success" });
      await onSearch();
    } catch (error) {
      console.log("操作取消", error);
    }
  }

  async function handleCanTransferOutClick(row: AccountVo) {
    if (isManagedDepositGl(row)) {
      notifyManagedDepositReadonly();
      return;
    }
    try {
      const action = row.canTransferOut ? "不可转出" : "可转出";
      await ElMessageBox.confirm(
        `确认${action}【${row.accountName}】账户吗？`,
        `${action}确认`,
        {
          confirmButtonText: "确定",
          cancelButtonText: "取消",
          type: "warning"
        }
      );
      if (row.canTransferOut) {
        await cannotTransferOutApi(row.groupId, row.accountId);
      } else {
        await canTransferOutApi(row.groupId, row.accountId);
      }
      message(`${action}成功`, { type: "success" });
      await onSearch();
    } catch (error) {
      console.log("操作取消", error);
    }
  }

  async function handleCanTransferInClick(row: AccountVo) {
    if (isManagedDepositGl(row)) {
      notifyManagedDepositReadonly();
      return;
    }
    try {
      const action = row.canTransferIn ? "不可转入" : "可转入";
      await ElMessageBox.confirm(
        `确认${action}【${row.accountName}】账户吗？`,
        `${action}确认`,
        {
          confirmButtonText: "确定",
          cancelButtonText: "取消",
          type: "warning"
        }
      );
      if (row.canTransferIn) {
        await cannotTransferInApi(row.groupId, row.accountId);
      } else {
        await canTransferInApi(row.groupId, row.accountId);
      }
      message(`${action}成功`, { type: "success" });
      await onSearch();
    } catch (error) {
      console.log("操作取消", error);
    }
  }

  async function handleIncludeClick(row: AccountVo) {
    if (isManagedDepositGl(row)) {
      notifyManagedDepositReadonly();
      return;
    }
    try {
      const action = row.include ? "不计入" : "计入";
      await ElMessageBox.confirm(
        `确认${action}【${row.accountName}】账户吗？`,
        `${action}确认`,
        {
          confirmButtonText: "确定",
          cancelButtonText: "取消",
          type: "warning"
        }
      );
      if (row.include) {
        await excludeAccountApi(row.groupId, row.accountId);
      } else {
        await includeAccountApi(row.groupId, row.accountId);
      }
      message(`${action}成功`, { type: "success" });
      await onSearch();
    } catch (error) {
      console.log("操作取消", error);
    }
  }

  async function handleStatusClick(row: AccountVo) {
    if (isManagedDepositGl(row)) {
      notifyManagedDepositReadonly();
      return;
    }
    try {
      const action = row.enable ? "停用" : "启用";
      await ElMessageBox.confirm(
        `确认${action}【${row.accountName}】账户吗？`,
        `${action}确认`,
        {
          confirmButtonText: "确定",
          cancelButtonText: "取消",
          type: "warning"
        }
      );

      if (row.enable) {
        await disableAccountApi(row.groupId, row.accountId);
      } else {
        await enableAccountApi(row.groupId, row.accountId);
      }
      message(`${action}成功`, { type: "success" });
      await onSearch();
    } catch (error) {
      console.log("操作取消", error);
    }
  }

  async function handleMove2RecycleBin(row: AccountVo) {
    if (isManagedDepositGl(row)) {
      notifyManagedDepositReadonly();
      return;
    }
    try {
      const confirmMessage =
        row.balance && row.balance !== 0
          ? "账户余额不为零，移入回收站后将从资产统计中排除，确认继续？"
          : `确认将【${row.accountName}】账户移入回收站吗？`;

      await ElMessageBox.confirm(confirmMessage, "移入回收站确认", {
        confirmButtonText: "确定",
        cancelButtonText: "取消",
        type: "warning"
      });

      loading.value = true;
      await moveAccount2RecycleBinApi(row.groupId, row.accountId);
      message(`已将【${row.accountName}】账户移入回收站`, { type: "success" });
      await onSearch();
    } catch (e) {
      if (e !== "cancel" && e instanceof Error) {
        message(e.message || "移入回收站失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  async function resetForm() {
    searchForm.pageSize = 10;
    searchForm.pageNum = 1;
    searchForm.accountName = null;
    searchForm.currencyCode = null;
    searchForm.include = null;
    searchForm.canExpense = null;
    searchForm.canIncome = null;
    searchForm.canTransferOut = null;
    searchForm.canTransferIn = null;
    searchForm.enable = null;
    const defaultGroup = await getDefaultGroupId();
    searchForm.groupId = defaultGroup.data;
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

  function reconcileAccounts(row: AccountVo) {
    router.push({
      path: "/fortune/bill/index",
      query: {
        groupId: row.groupId,
        accountId: row.accountId
      }
    });
  }

  function goDepositManage() {
    router.push({
      path: "/fortune/deposit/index",
      query: searchForm.groupId ? { groupId: searchForm.groupId } : undefined
    });
  }

  function openAdjustDialog(row: AccountVo) {
    if (isManagedDepositGl(row)) {
      notifyManagedDepositReadonly();
      return;
    }
    currentRow.value = row;
    adjustVisible.value = true;
  }

  function openEditDialog(type: "add" | "edit", row: AccountVo) {
    if (type === "edit" && isManagedDepositGl(row)) {
      notifyManagedDepositReadonly();
      return;
    }
    opType.value = type;
    currentRow.value = row;
    modalVisible.value = true;
  }

  return {
    searchForm,
    loading,
    columns,
    dataList,
    pagination,
    accountTypeOptions,
    currencyTemplateOptions,
    groupOptions,
    adjustVisible,
    modalVisible,
    currentRow,
    opType,
    resetForm,
    onSearch,
    handleMove2RecycleBin,
    handleSizeChange,
    handleCurrentChange,
    reconcileAccounts,
    goDepositManage,
    openAdjustDialog,
    openEditDialog
  };
}
