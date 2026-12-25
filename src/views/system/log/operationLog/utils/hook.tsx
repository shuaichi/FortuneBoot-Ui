import dayjs from "dayjs";
import descriptionForm from "../description.vue";
import { message } from "@/utils/message";
import { addDialog, closeDialog } from "@/components/ReDialog";
import { ElMessageBox, type Sort } from "element-plus";
import {
  type OperationLogsQuery,
  getOperationLogListApi,
  deleteOperationLogApi,
  exportOperationLogExcelApi
} from "@/api/system/log";
import { reactive, ref, onMounted, h, toRaw } from "vue";
import { useUserStoreHook } from "@/store/modules/user";
import { CommonUtils } from "@/utils/common";
import type { PaginationProps } from "@pureadmin/table";

export function useOperationLogHook() {
  const getOperationStatusMeta = (val: unknown) =>
    useUserStoreHook().dictionaryMap["sysOperationLog.status"]?.[String(val)];
  const getBusinessTypeMeta = (val: unknown) =>
    useUserStoreHook().dictionaryMap["sysOperationLog.businessType"]?.[
      String(val)
    ];

  const defaultSort: Sort = {
    prop: "operationTime",
    order: "descending"
  };

  const pagination = reactive<PaginationProps>({
    total: 0,
    pageSize: 10,
    pageSizes: [10, 20, 50, 100],
    currentPage: 1,
    background: true
  });

  const timeRange = ref([]);

  // 设置默认时间范围为最近14天
  const initDefaultTimeRange = () => {
    const endDate = dayjs().format("YYYY-MM-DD");
    const startDate = dayjs().subtract(14, "day").format("YYYY-MM-DD");
    timeRange.value = [startDate, endDate];
  };

  // 禁用未来日期
  const disabledDate = (time: Date) => {
    return time.getTime() > Date.now();
  };

  // 初始化默认时间范围
  initDefaultTimeRange();

  const searchFormParams = reactive<OperationLogsQuery>({
    beginTime: undefined,
    endTime: undefined,
    businessType: undefined,
    requestModule: undefined,
    status: undefined,
    username: undefined,
    timeRangeColumn: defaultSort.prop
  });

  const dataList = ref([]);
  const pageLoading = ref(true);
  const multipleSelection = ref([]);

  const columns: TableColumnList = [
    {
      type: "selection",
      align: "left"
    },
    {
      label: "操作编号",
      prop: "operationId",
      minWidth: 100
    },
    {
      label: "业务模块",
      prop: "requestModule",
      minWidth: 120
    },
    {
      label: "操作类型",
      prop: "businessType",
      minWidth: 120,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={getBusinessTypeMeta(row.businessType)?.cssTag || "info"}
          effect="plain"
        >
          {getBusinessTypeMeta(row.businessType)?.label ?? row.businessType}
        </el-tag>
      )
    },
    {
      label: "请求方式",
      prop: "requestMethod",
      minWidth: 120
    },
    {
      label: "操作人员",
      prop: "username",
      minWidth: 120
    },
    {
      label: "登录地址",
      prop: "operatorIp",
      minWidth: 120
    },
    {
      label: "状态",
      prop: "status",
      minWidth: 120,
      cellRenderer: ({ row, props }) => (
        <el-tag
          size={props.size}
          type={getOperationStatusMeta(row.status)?.cssTag || "info"}
          effect="plain"
        >
          {getOperationStatusMeta(row.status)?.label ?? row.status}
        </el-tag>
      )
    },
    {
      label: "状态名",
      prop: "statusStr",
      minWidth: 120,
      hide: true
    },
    {
      label: "操作时间",
      minWidth: 160,
      prop: "operationTime",
      sortable: "custom",
      formatter: ({ operationTime }) =>
        dayjs(operationTime).format("YYYY-MM-DD HH:mm:ss")
    },
    {
      label: "操作",
      fixed: "right",
      width: 140,
      slot: "operation"
    }
  ];

  async function onSearch() {
    // 点击搜索的时候 需要重置分页
    pagination.currentPage = 1;
    getOperationLogList();
  }

  function resetForm(formEl, tableRef) {
    if (!formEl) return;
    // 清空查询参数
    formEl.resetFields();
    // 清空排序
    searchFormParams.orderColumn = undefined;
    searchFormParams.orderDirection = undefined;
    // 重置时间查询为默认值（最近14天）
    // Form组件的resetFields方法无法清除datepicker里面的数据。
    initDefaultTimeRange();
    searchFormParams.beginTime = undefined;
    searchFormParams.endTime = undefined;
    tableRef.getTableRef().clearSort();
    // 重置分页并查询
    onSearch();
  }

  async function getOperationLogList(sort?: Sort) {
    pageLoading.value = true;
    if (sort) {
      if (sort.prop && sort.order) {
        searchFormParams.orderColumn = sort.prop;
        searchFormParams.orderDirection = sort.order;
      } else {
        searchFormParams.orderColumn = defaultSort.prop;
        searchFormParams.orderDirection = defaultSort.order;
      }
    }
    CommonUtils.fillPaginationParams(searchFormParams, pagination);
    CommonUtils.fillTimeRangeParams(searchFormParams, timeRange.value);

    const { data } = await getOperationLogListApi(
      toRaw(searchFormParams)
    ).finally(() => {
      pageLoading.value = false;
    });
    dataList.value = data.rows;
    pagination.total = data.total;
  }

  async function exportAllExcel(sort: Sort = defaultSort) {
    if (sort != null) {
      CommonUtils.fillSortParams(searchFormParams, sort);
    }
    CommonUtils.fillPaginationParams(searchFormParams, pagination);
    CommonUtils.fillTimeRangeParams(searchFormParams, timeRange.value);

    exportOperationLogExcelApi(toRaw(searchFormParams), "操作日志.xlsx");
  }

  async function handleDelete(row) {
    await deleteOperationLogApi([row.operationId]).then(() => {
      message(`您删除了操作编号为${row.operationId}的这条数据`, {
        type: "success"
      });
      // 刷新列表
      getOperationLogList();
    });
  }

  async function handleBulkDelete(tableRef) {
    if (multipleSelection.value.length === 0) {
      message("请选择需要删除的数据", { type: "warning" });
      return;
    }

    ElMessageBox.confirm(
      `确认要<strong>删除</strong>编号为<strong style='color:var(--el-color-primary)'>[ ${multipleSelection.value} ]</strong>的日志吗?`,
      "系统提示",
      {
        confirmButtonText: "确定",
        cancelButtonText: "取消",
        type: "warning",
        dangerouslyUseHTMLString: true,
        draggable: true
      }
    )
      .then(async () => {
        await deleteOperationLogApi(multipleSelection.value).then(() => {
          message(`您删除了日志编号为[ ${multipleSelection.value} ]的数据`, {
            type: "success"
          });
          // 刷新列表
          getOperationLogList();
        });
      })
      .catch(() => {
        message("取消删除", {
          type: "info"
        });
        // 清空checkbox选择的数据
        tableRef.getTableRef().clearSelection();
      });
  }

  function openDialog(row) {
    addDialog({
      title: "日志详情",
      width: "60%",
      draggable: true,
      fullscreenIcon: false,
      closeOnClickModal: true,
      contentRenderer: () => h(descriptionForm, toRaw(row)),
      footerButtons: [
        {
          label: "关闭",
          text: true,
          size: "large",
          bg: true,
          btnClick: ({ dialog: { options, index } }) => {
            closeDialog(options, index);
          }
        }
      ]
    });
  }

  onMounted(() => {
    getOperationLogList();
  });

  return {
    searchFormParams,
    pageLoading,
    columns,
    dataList,
    pagination,
    defaultSort,
    timeRange,
    multipleSelection,
    disabledDate,
    onSearch,
    exportAllExcel,
    // exportExcel,
    getOperationLogList,
    resetForm,
    openDialog,
    handleDelete,
    handleBulkDelete
  };
}
