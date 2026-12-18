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
import {
  ACCOUNT_TYPE,
  ACCOUNT_TYPE_CREATE_OPTIONS,
  ACCOUNT_TYPE_OPTIONS
} from "@/utils/accountTypes";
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

  // 列表筛选用全部类型（含固定存款）；新建账户表单另用 CREATE_OPTIONS（不含 5）
  const accountTypeOptions = ACCOUNT_TYPE_OPTIONS;
  const accountTypeCreateOptions = ACCOUNT_TYPE_CREATE_OPTIONS;

  const columns: TableColumnList = [
    {
      label: "账户名称",
      prop: "accountName",
      width: 180,
      align: "left",
      cellRenderer: ({ row }) => {
        const icon = getAccountIcon(row);
        return (
          <div class="flex items-center whitespace-nowrap">
            {icon ? (
              <IconifyIconOnline icon={icon} class="mr-1 shrink-0" />
            ) : null}
            <span class="min-w-0 truncate" title={row.accountName}>
              {row.accountName}
            </span>
          </div>
        );
      }
    },
    {
      label: "账户类型",
      prop: "accountType",
      width: 100,
      formatter: ({ accountType }) =>
        accountTypeOptions.find(t => t.value === accountType)?.label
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
        if (!balance) {
          return "-";
        }
        const formattedAmount = balance
          .toString()
          .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        // 通过全局工具获取币种符号
        const symbol = getCurrencySymbol(currencyCode);
        if (symbol && symbol !== currencyCode) {
          // 主要货币符号和金额之间无空格
          return `${symbol}${formattedAmount}`;
        } else if (currencyCode) {
          // 货币编码和金额之间有空格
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
        // 通过全局工具获取币种符号
        const symbol = getCurrencySymbol(currencyCode);
        if (symbol && symbol !== currencyCode) {
          // 主要货币符号和金额之间无空格
          return `${symbol}${formattedAmount}`;
        } else if (currencyCode) {
          // 货币编码和金额之间有空格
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
          class="cursor-pointer"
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
          class="cursor-pointer"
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
          class="cursor-pointer"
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
          class="cursor-pointer"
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
          class="cursor-pointer"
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
          class="cursor-pointer"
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
    if (groupRes.data.length === 0) {
      message("请先启用或创建分组");
    }
    groupOptions.value = groupRes.data;
    searchForm.groupId = defaultGroupRes.data;
    searchForm.recycleBin = false;
    searchForm.accountType = 1;
    const currency = await getCurrencyTemplate();
    currencyTemplateOptions.value = currency.data;
    await onSearch();
  });

  async function onSearch(barRef?: any) {
    try {
      loading.value = true;
      hideColumn(barRef);
      const data = await getFortuneAccountPage(searchForm);
      dataList.value = data.data.rows;
      pagination.total = data.data.total;
    } catch (e) {
      message(e.message || "查询失败", { type: "error" });
    } finally {
      loading.value = false;
    }
  }

  function hideColumn(barRef?: any) {
    const type = searchForm.accountType;
    // 固定存款（5）与贷款（4）不适用额度/账单日/还款日/利率，统一隐藏
    const hideCredit = type === ACCOUNT_TYPE.CREDIT;
    const hideLoanOrDeposit =
      type === ACCOUNT_TYPE.LOAN || type === ACCOUNT_TYPE.DEPOSIT;
    barRef?.handleCheckColumnListChange(hideLoanOrDeposit, "利率");
    barRef?.handleCheckColumnListChange(
      hideLoanOrDeposit || hideCredit,
      "额度"
    );
    barRef?.handleCheckColumnListChange(hideCredit, "账单日");
    barRef?.handleCheckColumnListChange(
      hideLoanOrDeposit || hideCredit,
      "还款日"
    );
  }

  async function handleCanExpenseClick(row: AccountVo) {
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
    try {
      // 根据账户余额情况显示不同的确认提示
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
      // 用户取消操作不显示错误信息
      if (e !== "cancel") {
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
    console.log(row);
    router.push({
      path: "/fortune/bill/index",
      query: {
        groupId: row.groupId,
        accountId: row.accountId
      }
    });
  }

  function openAdjustDialog(row: AccountVo) {
    currentRow.value = row;
    adjustVisible.value = true;
  }

  function openEditDialog(type: "add" | "edit", row: AccountVo) {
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
    accountTypeCreateOptions,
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
    openAdjustDialog,
    openEditDialog
  };
}
