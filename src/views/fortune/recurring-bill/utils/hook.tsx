import { reactive, ref } from "vue";
import { message } from "@/utils/message";
import { ElMessageBox } from "element-plus";
import { usePublicHooks } from "@/views/system/hooks";
import dayjs from "dayjs";
import {
  getRecurringBillPageApi,
  recurringBillDisableApi,
  recurringBillEnableApi,
  type RecurringBillQuery,
  type RecurringBillVo,
  removeRecurringBillApi
} from "@/api/fortune/recurring-bill";

export function useHook() {
  const { tagStyle } = usePublicHooks();
  const loading = ref(false);
  const canOperate = ref(true);
  const dataList = ref<RecurringBillVo[]>([]);
  const searchForm = reactive<RecurringBillQuery>({});
  const pagination = reactive({
    total: 0,
    pageSize: 10,
    pageSizes: [10, 20, 50, 100],
    currentPage: 1,
    background: true
  });
  const billTypeOptions = [
    { value: 1, label: "支出" },
    { value: 2, label: "收入" },
    { value: 3, label: "转账" }
  ];

  const columns: TableColumnList = [
    {
      label: "名称",
      prop: "ruleName",
      width: 120
    },
    {
      label: "cron表达式",
      prop: "cronExpression",
      width: 120
    },
    {
      label: "启用状态",
      prop: "enable",
      width: 90,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          style={tagStyle.value(row.enable ? 1 : 0)}
          onClick={canOperate.value ? () => handleEnableClick(row) : undefined}
          class={canOperate.value ? "cursor-pointer" : ""}
        >
          {row.enable ? "启用" : "停用"}
        </el-tag>
      )
    },
    {
      label: "开始日期",
      prop: "startDate",
      minWidth: 120
    },
    {
      label: "结束日期",
      prop: "endDate",
      width: 160
    },
    {
      label: "最大执行次数",
      prop: "maxExecutions",
      minWidth: 120
    },
    {
      label: "已经执行次数",
      prop: "executedCount",
      minWidth: 120
    },
    {
      label: "最后一次执行时间",
      prop: "lastExecutedTime",
      width: 158
    },
    {
      label: "下次执行时间",
      prop: "nextExecutionTime",
      width: 158
    },
    {
      label: "补偿策略",
      prop: "recoveryStrategy",
      width: 120
    },
    {
      label: "最大补偿次数",
      prop: "maxRecoveryCount",
      width: 120
    },
    {
      label: "上次补偿时间",
      prop: "lastRecoveryCheck",
      width: 158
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
      width: 180
    }
  ];

  async function onSearch() {
    if (!searchForm.bookId) {
      dataList.value = [];
      pagination.total = 0;
      return;
    }
    try {
      loading.value = true;
      const { data } = await getRecurringBillPageApi(searchForm);
      dataList.value = data.rows.map((item: any) => ({
        ...item,
        lastExecutedTime: item.lastExecutedTime
          ? formatDateTime(item.lastExecutedTime, null)
          : null,
        nextExecutionTime: item.nextExecutionTime
          ? formatDateTime(item.nextExecutionTime, null)
          : null,
        lastRecoveryCheck: item.lastRecoveryCheck
          ? formatDateTime(item.lastRecoveryCheck, null)
          : null,
        startDate: item.startDate
          ? formatDateTime(item.startDate, "YYYY-MM-DD")
          : null,
        endDate: item.endDate
          ? formatDateTime(item.endDate, "YYYY-MM-DD")
          : null
      }));
      pagination.total = data.total;
    } catch (e: unknown) {
      if (e instanceof Error) {
        message(e.message || "查询失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  function formatDateTime(dateStr: string, template: string) {
    return dayjs(dateStr).format(template ? template : "YYYY-MM-DD HH:mm:ss");
  }

  async function handleDelete(row: RecurringBillVo) {
    try {
      loading.value = true;
      await removeRecurringBillApi(row.bookId, row.ruleId);
      message(`已删除【${row.ruleName}】周期记账规则`, { type: "success" });
      await onSearch();
    } catch (e: unknown) {
      if (e instanceof Error) {
        message(e.message || "删除失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  async function handleEnableClick(row: RecurringBillVo) {
    if (!canOperate.value) return;
    try {
      const action = row.enable ? "停用" : "启用";
      await ElMessageBox.confirm(
        `确认${action}【${row.ruleName}】周期记账规则吗？`,
        `${action}确认`,
        { confirmButtonText: "确定", cancelButtonText: "取消" }
      );

      if (row.enable) {
        await recurringBillDisableApi(row.bookId, row.ruleId);
      } else {
        await recurringBillEnableApi(row.bookId, row.ruleId);
      }

      message(`${action}成功`);
      await onSearch();
    } catch {
      // 操作取消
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
    searchForm.enable = null;
    searchForm.remark = null;
    await onSearch();
  }

  return {
    searchForm,
    dataList,
    columns,
    loading,
    canOperate,
    pagination,
    billTypeOptions,
    onSearch,
    handleDelete,
    handleSizeChange,
    handleCurrentChange,
    resetForm
  };
}
