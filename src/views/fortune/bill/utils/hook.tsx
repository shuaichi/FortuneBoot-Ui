import { reactive, ref } from "vue";
import { message } from "@/utils/message";
import { ElMessageBox, type Sort } from "element-plus";
import { usePublicHooks } from "@/views/system/hooks";
import {
  type BillQuery,
  type BillVo,
  getBillPage,
  deleteBillApi,
  confirmBillApi,
  unConfirmBillApi,
  includeBillApi,
  excludeBillApi,
  exportBillExcelApi,
  exportBillImportExcelApi
} from "@/api/fortune/bill";
import dayjs from "dayjs";
import {
  type BillStatisticsVo,
  getBillStatistics
} from "@/api/fortune/include";
import { getCurrencySymbol } from "@/utils/currency";
import { getDepositBillPermissions } from "@/utils/depositContract";
import { ACCOUNT_FALLBACK_ICON } from "@/utils/accountIcon";
import { IconifyIconOnline } from "@/components/ReIcon";
import {
  BILL_TYPE_OPTIONS,
  BILL_TYPE_REFUND,
  getCashDirection
} from "@/views/fortune/finance-order/utils/order-contract";
import {
  REFUND_STATUS_META,
  resolveRefundMetrics
} from "./refund-contract";

// 名称前渲染图标（无自定义图标时回退默认图标）
const renderNameWithIcon = (
  icon: string,
  fallback: string,
  text: string
): any => {
  if (!text || text === "-") return <span>-</span>;
  return (
    <div class="flex items-center whitespace-nowrap">
      <IconifyIconOnline icon={icon || fallback} class="mr-1 shrink-0" />
      <span class="min-w-0 truncate" title={text}>
        {text}
      </span>
    </div>
  );
};

// 千分位 + 两位小数格式化（纯函数）
const formatMoney = (val: unknown): string => {
  if (val == null || val === "") return "-";
  const num = Number(val);
  if (Number.isNaN(num)) return "-";
  return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
};

// 带币种符号格式化
const withSymbol = (sym: string, code: string, val: unknown): string =>
  sym && sym !== code
    ? `${sym}${formatMoney(val)}`
    : `${code} ${formatMoney(val)}`;

// 安全数字
const toNum = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

interface ExtraSums {
  fee: number; // 手续费总额（accountSide=1）
  discount: number; // 优惠总额（accountSide=1）
  feeTo: number; // 手续费总额（accountSide=2）
  discountTo: number; // 优惠总额（accountSide=2）
}

/**
 * 汇总附加费用/优惠：
 * 默认 accountSide=1（转出方/主账户）。
 * 转账场景下 accountSide=2 表示作用于转入方金额。
 */
function sumExtras(extras: any[] | undefined): ExtraSums {
  const init: ExtraSums = { fee: 0, discount: 0, feeTo: 0, discountTo: 0 };
  if (!Array.isArray(extras) || extras.length === 0) return init;
  return extras.reduce<ExtraSums>((acc, e) => {
    const amount = toNum(e?.amount);
    if (amount <= 0) return acc;
    const isToSide = e?.accountSide === 2;
    if (e?.extraType === 1) {
      return isToSide
        ? { ...acc, feeTo: acc.feeTo + amount }
        : { ...acc, fee: acc.fee + amount };
    }
    if (e?.extraType === 2) {
      return isToSide
        ? { ...acc, discountTo: acc.discountTo + amount }
        : { ...acc, discount: acc.discount + amount };
    }
    return acc;
  }, init);
}

// 计算实际金额：原始金额 + 手续费 - 优惠（不可变）
const applyExtras = (base: unknown, fee: number, discount: number): number =>
  toNum(base) + fee - discount;

/**
 * 账单金额主文案（已应用手续费/优惠）。
 * - 非转账：实际金额 = amount + fee - discount
 * - 转账（同币种）：仅展示转出方实际金额
 * - 转账（不同币种）：转出方应用 from-side 的 fee/discount，转入方应用 to-side 的 fee/discount
 */
function formatBillAmount(params: {
  amount: number;
  convertedAmount: number;
  currencyCode: string;
  toCurrencyCode: string;
  billType: number;
  sums: ExtraSums;
}): string {
  const {
    amount,
    convertedAmount,
    currencyCode,
    toCurrencyCode,
    billType,
    sums
  } = params;

  if (
    billType === 3 &&
    currencyCode &&
    toCurrencyCode &&
    currencyCode !== toCurrencyCode
  ) {
    const fromSym = getCurrencySymbol(currencyCode);
    const toSym = getCurrencySymbol(toCurrencyCode);
    const fromActual = applyExtras(amount, sums.fee, sums.discount);
    const toActual = applyExtras(convertedAmount, sums.feeTo, sums.discountTo);
    return `${withSymbol(fromSym, currencyCode, fromActual)} -> ${withSymbol(
      toSym,
      toCurrencyCode,
      toActual
    )}`;
  }

  // 非转账或同币种转账：合并 from/to 两侧调整
  const totalFee = sums.fee + sums.feeTo;
  const totalDiscount = sums.discount + sums.discountTo;
  const sym = getCurrencySymbol(currencyCode);
  const actual = applyExtras(amount, totalFee, totalDiscount);
  return withSymbol(sym, currencyCode, actual);
}

/**
 * 附加费用/优惠副提示文案：展示原始金额与调整明细。
 * 例：原 ¥3.00 +手续费 1.00 -优惠 2.00
 */
function formatExtrasTip(params: {
  amount: number;
  currencyCode: string;
  sums: ExtraSums;
}): string {
  const { amount, currencyCode, sums } = params;
  const totalFee = sums.fee + sums.feeTo;
  const totalDiscount = sums.discount + sums.discountTo;
  if (totalFee <= 0 && totalDiscount <= 0) return "";
  const sym = getCurrencySymbol(currencyCode);
  const parts: string[] = [`原 ${withSymbol(sym, currencyCode, amount)}`];
  if (totalFee > 0) parts.push(`+手续费 ${formatMoney(totalFee)}`);
  if (totalDiscount > 0) parts.push(`-优惠 ${formatMoney(totalDiscount)}`);
  return parts.join(" ");
}

export interface UseBillHookOptions {
  onOpenDetail?: (row: BillVo, jumpToOrigin?: boolean) => void;
}

export function useHook(options?: UseBillHookOptions) {
  const { tagStyle } = usePublicHooks();
  const loading = ref(false);
  const dataList = ref<BillVo[]>([]);
  const defaultSort: Sort = {
    prop: "tradeTime",
    order: "descending"
  };
  const searchForm = reactive<BillQuery>({
    orderColumn: defaultSort.prop,
    orderDirection: defaultSort.order
  });
  const pagination = reactive({
    total: 0,
    pageSize: 10,
    pageSizes: [10, 20, 50, 100],
    currentPage: 1,
    background: true
  });
  const billStatistics = ref<BillStatisticsVo>();
  const billTypeOptions = BILL_TYPE_OPTIONS;

  const resolveDirectionColor = (row: BillVo): string => {
    const direction = getCashDirection(row.billType, row.orderComponent);
    if (direction === 1) return "var(--fortune-income-color)";
    if (direction === -1) return "var(--fortune-expense-color)";
    return "var(--el-text-color-primary)";
  };

  const columns: TableColumnList = [
    {
      label: "所属账本",
      prop: "bookName",
      minWidth: 110,
      align: "left",
      headerAlign: "center",
      hide: true
    },
    {
      label: "标题",
      prop: "title",
      minWidth: 235,
      align: "left",
      headerAlign: "center",
      showOverflowTooltip: false,
      cellRenderer: ({ row }) => {
        const perm = getDepositBillPermissions(
          row.depositBillRole,
          row.depositId
        );
        const refundMetrics =
          row.billType === 1 ? resolveRefundMetrics(row) : null;
        const showRefundBadge =
          refundMetrics != null &&
          (refundMetrics.status === "PARTIAL" ||
            refundMetrics.status === "FULL");
        const isRefundBill =
          row.billType === BILL_TYPE_REFUND && row.refundOfBillId != null;

        return (
          <div class="flex items-center gap-1.5 whitespace-nowrap">
            <span
              class="min-w-0 truncate cursor-pointer hover:text-[var(--el-color-primary)] transition-colors"
              title={row.title}
              onClick={() => options?.onOpenDetail?.(row, false)}
            >
              {row.title || "-"}
            </span>
            {perm.isDepositBill ? (
              <el-tag
                size="small"
                type="warning"
                effect="plain"
                class="shrink-0"
              >
                {perm.roleLabel}
              </el-tag>
            ) : null}
            {showRefundBadge && refundMetrics ? (
              <el-tag
                size="small"
                type={REFUND_STATUS_META[refundMetrics.status].tagType}
                effect="plain"
                class="shrink-0 cursor-pointer"
                title="点击查看关联退款明细"
                onClick={() => options?.onOpenDetail?.(row, false)}
              >
                {REFUND_STATUS_META[refundMetrics.status].label}
              </el-tag>
            ) : null}
            {isRefundBill ? (
              <el-tag
                size="small"
                type="info"
                effect="plain"
                class="shrink-0 cursor-pointer hover:border-[var(--el-color-primary)]"
                title={`点击查看原支出单：${row.refundOfBillTitle || "#" + row.refundOfBillId}`}
                onClick={() => options?.onOpenDetail?.(row, true)}
              >
                查看原单
              </el-tag>
            ) : null}
          </div>
        );
      }
    },
    {
      label: "类型",
      prop: "billType",
      width: 82,
      cellRenderer: ({ row }) => {
        const type = billTypeOptions.find(t => t.value === row.billType);
        if (row.billType === BILL_TYPE_REFUND) {
          return (
            <el-tag size="small" type="success" effect="plain">
              {type?.label ?? "退款"}
            </el-tag>
          );
        }
        return (
          <span
            class="font-medium"
            style={{ color: resolveDirectionColor(row) }}
          >
            {type?.label ?? `未知(${row.billType ?? "-"})`}
          </span>
        );
      }
    },
    {
      label: "金额",
      prop: "convertedAmount",
      minWidth: 138,
      align: "right",
      headerAlign: "center",
      sortable: "custom",
      showOverflowTooltip: false,
      cellRenderer: ({ row }) => {
        const {
          amount,
          convertedAmount,
          currencyCode,
          toCurrencyCode,
          billType,
          extras
        } = row;
        const sums = sumExtras(extras);
        const mainText = formatBillAmount({
          amount,
          convertedAmount,
          currencyCode,
          toCurrencyCode,
          billType,
          sums
        });
        const extrasTip = formatExtrasTip({ amount, currencyCode, sums });
        const refundTip =
          billType === 1 && toNum(row.refundedAmount) > 0
            ? `已退 ${withSymbol(getCurrencySymbol(currencyCode), currencyCode, row.refundedAmount)}`
            : "";
        return (
          <div class="leading-snug">
            <div
              class="font-mono font-medium whitespace-nowrap"
              style={{ color: resolveDirectionColor(row) }}
            >
              {mainText}
            </div>
            {refundTip ? (
              <div
                class="text-[11px] leading-tight text-[var(--el-text-color-secondary)] truncate"
                title={refundTip}
              >
                ({refundTip})
              </div>
            ) : null}
            {extrasTip ? (
              <div
                class="text-[11px] leading-tight text-[var(--el-text-color-secondary)] truncate"
                title={extrasTip}
              >
                ({extrasTip})
              </div>
            ) : null}
          </div>
        );
      }
    },
    {
      label: "账户",
      prop: "accountName",
      minWidth: 160,
      align: "left",
      headerAlign: "center",
      showOverflowTooltip: false,
      cellRenderer: ({ row }) => {
        if (!row.accountName) return <span>-</span>;
        // 转账展示「转出账户 → 转入账户」，两个账户图标都要带上
        if (row.billType === 3 && row.toAccountName) {
          return (
            <div class="flex items-center whitespace-nowrap">
              <IconifyIconOnline
                icon={row.accountIcon || ACCOUNT_FALLBACK_ICON}
                class="mr-1 shrink-0"
              />
              <span class="min-w-0 truncate" title={row.accountName}>
                {row.accountName}
              </span>
              <span class="mx-1 shrink-0">→</span>
              <IconifyIconOnline
                icon={row.toAccountIcon || ACCOUNT_FALLBACK_ICON}
                class="mr-1 shrink-0"
              />
              <span class="min-w-0 truncate" title={row.toAccountName}>
                {row.toAccountName}
              </span>
            </div>
          );
        }
        return renderNameWithIcon(
          row.accountIcon,
          ACCOUNT_FALLBACK_ICON,
          row.accountName
        );
      }
    },
    {
      label: "交易时间",
      prop: "tradeTime",
      width: 162,
      sortable: "custom"
    },
    {
      label: "分类",
      prop: "categoryName",
      minWidth: 118,
      align: "left",
      headerAlign: "center",
      showOverflowTooltip: false,
      cellRenderer: ({ row }) =>
        renderNameWithIcon(row.categoryIcon, "ep:menu", row.categoryName)
    },
    {
      label: "标签",
      prop: "tagName",
      minWidth: 118,
      align: "left",
      headerAlign: "center",
      showOverflowTooltip: false,
      cellRenderer: ({ row }) =>
        renderNameWithIcon(row.tagIcon, "ep:collection-tag", row.tagName)
    },
    {
      label: "交易对象",
      prop: "payeeName",
      minWidth: 115,
      align: "left",
      headerAlign: "center",
      showOverflowTooltip: false,
      cellRenderer: ({ row }) =>
        renderNameWithIcon(row.payeeIcon, "ep:shop", row.payeeName)
    },
    {
      label: "成员",
      prop: "memberName",
      width: 96,
      align: "left",
      headerAlign: "center",
      showOverflowTooltip: false,
      cellRenderer: ({ row }) =>
        renderNameWithIcon(row.memberIcon, "ep:user", row.memberName)
    },
    {
      label: "确认状态",
      prop: "confirm",
      width: 86,
      showOverflowTooltip: false,
      cellRenderer: ({ row, props }) => {
        const perm = getDepositBillPermissions(
          row.depositBillRole,
          row.depositId
        );
        return (
          <el-tag
            size={props.size}
            style={tagStyle.value(row.confirm ? 1 : 0)}
            onClick={() => handleConfirmClick(row)}
            class={perm.isDepositBill ? "cursor-not-allowed" : "cursor-pointer"}
          >
            {row.confirm ? "已确认" : "未确认"}
          </el-tag>
        );
      }
    },
    {
      label: "统计状态",
      prop: "include",
      width: 86,
      showOverflowTooltip: false,
      cellRenderer: ({ row, props }) => {
        const perm = getDepositBillPermissions(
          row.depositBillRole,
          row.depositId
        );
        return (
          <el-tag
            size={props.size}
            style={tagStyle.value(row.include ? 1 : 0)}
            onClick={() => handleIncludeClick(row)}
            class={perm.isDepositBill ? "cursor-not-allowed" : "cursor-pointer"}
          >
            {row.include ? "已统计" : "不统计"}
          </el-tag>
        );
      }
    },
    {
      label: "包含附件",
      prop: "hasFileDesc",
      width: 80
    },
    {
      label: "备注",
      prop: "remark",
      minWidth: 220,
      align: "left",
      headerAlign: "center"
    },
    {
      label: "操作",
      slot: "operation",
      fixed: "right",
      width: 192,
      showOverflowTooltip: false
    }
  ];

  async function onSearch(sort?: Sort) {
    if (!searchForm.bookId) {
      dataList.value = [];
      pagination.total = 0;
      billStatistics.value = undefined;
      return;
    }
    try {
      loading.value = true;
      if (sort) {
        if (sort.prop && sort.order) {
          searchForm.orderColumn = sort.prop;
          searchForm.orderDirection = sort.order;
        } else {
          searchForm.orderColumn = defaultSort.prop;
          searchForm.orderDirection = defaultSort.order;
        }
      }

      const params = {
        ...searchForm,
        tradeTimeStartTime: searchForm.tradeTimeRange?.[0],
        tradeTimeEndTime: searchForm.tradeTimeRange?.[1]
      };

      const { data } = await getBillPage(params);
      dataList.value = data.rows.map(item => ({
        ...item,
        tradeTime: formatDateTime(item.tradeTime),
        tagName: item.tagList
          ? item.tagList.map(tag => tag.tagName).join(", ")
          : "-",
        tagIcon: item.tagList?.[0]?.icon ?? null,
        categoryName: item.categoryAmountPair
          ? item.categoryAmountPair
              .map(category => category.categoryName)
              .join(", ")
          : "-",
        categoryIcon: item.categoryAmountPair?.[0]?.icon ?? null,
        memberName: item.memberList
          ? item.memberList.map(member => member.memberName).join(", ")
          : "-",
        memberIcon: item.memberList?.[0]?.icon ?? null,
        payeeName: item.payeeName ? item.payeeName : "-",
        payeeIcon: item.payeeIcon ?? null,
        hasFileDesc: item.hasFile ? "是" : "否"
      }));
      pagination.total = data.total;
      const statisticsRes = await getBillStatistics(params);
      billStatistics.value = statisticsRes.data;
    } catch (e: unknown) {
      if (e instanceof Error) {
        message(e.message || "查询失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  function formatDateTime(dateStr: string) {
    return dayjs(dateStr).format("YYYY-MM-DD HH:mm:ss");
  }

  async function handleDelete(row) {
    const perm = getDepositBillPermissions(row.depositBillRole, row.depositId);
    if (!perm.allowDelete) {
      message(perm.disableDeleteReason || "该笔存单派生流水不可删除", {
        type: "warning"
      });
      return;
    }
    try {
      let confirmMessage = `确定要删除【${row.title}】账单吗？`;
      if (perm.isDepositBill && perm.deleteConfirmHint) {
        confirmMessage = perm.deleteConfirmHint;
      } else {
        const warnings: string[] = [];
        if (row.confirm) {
          warnings.push("已确认");
        }
        if (row.include) {
          warnings.push("已统计");
        }
        if (row.hasFileDesc && row.hasFileDesc !== "无附件") {
          warnings.push("包含附件");
        }
        if (warnings.length > 0) {
          confirmMessage = `该账单${warnings.join("、")}，删除后数据将无法恢复`;
          if (row.hasFileDesc && row.hasFileDesc !== "无附件") {
            confirmMessage += "，附件也将被清除";
          }
          confirmMessage += "。确定要删除吗？";
        }
      }

      await ElMessageBox.confirm(confirmMessage, "删除确认", {
        confirmButtonText: "确定删除",
        cancelButtonText: "取消",
        type: "warning"
      });

      loading.value = true;
      await deleteBillApi(row.bookId, row.billId);
      message(`已删除【${row.title}】账单`, { type: "success" });
      await onSearch();
    } catch (e) {
      if (e !== "cancel" && e instanceof Error) {
        message(e.message || "删除失败", { type: "error" });
      }
    } finally {
      loading.value = false;
    }
  }

  async function handleConfirmClick(row) {
    const perm = getDepositBillPermissions(row.depositBillRole, row.depositId);
    if (perm.isDepositBill) {
      message("存单派生流水的确认状态由存单模块统一托管，不可单独切换", {
        type: "warning"
      });
      return;
    }
    try {
      const action = row.confirm ? "取消确认" : "确认";
      await ElMessageBox.confirm(
        `确认${action}【${row.title}】账单吗？`,
        `${action}确认`,
        { confirmButtonText: "确定", cancelButtonText: "取消" }
      );

      if (row.confirm) {
        await unConfirmBillApi(row.bookId, row.billId);
      } else {
        await confirmBillApi(row.bookId, row.billId);
      }

      message(`${action}成功`);
      await onSearch();
    } catch (error) {
      console.log("操作取消", error);
    }
  }

  async function handleIncludeClick(row) {
    const perm = getDepositBillPermissions(row.depositBillRole, row.depositId);
    if (perm.isDepositBill) {
      message("存单派生流水的统计状态由存单模块统一托管，不可单独切换", {
        type: "warning"
      });
      return;
    }
    try {
      const action = row.include ? "排除统计" : "包含统计";
      await ElMessageBox.confirm(
        `确认${action}【${row.title}】账单吗？`,
        `${action}确认`,
        { confirmButtonText: "确定", cancelButtonText: "取消" }
      );

      if (row.include) {
        await excludeBillApi(row.bookId, row.billId);
      } else {
        await includeBillApi(row.bookId, row.billId);
      }

      message(`${action}成功`);
      await onSearch();
    } catch (error) {
      console.log("操作取消", error);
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
    searchForm.tradeTimeRange = [null, null];
    searchForm.accountId = null;
    searchForm.billType = null;
    searchForm.title = null;
    searchForm.amountMin = null;
    searchForm.amountMax = null;
    searchForm.categoryIds = [];
    searchForm.tagIds = [];
    searchForm.memberIds = [];
    searchForm.payeeId = null;
    searchForm.confirm = null;
    searchForm.include = null;
    searchForm.remark = null;
    searchForm.orderColumn = defaultSort.prop;
    searchForm.orderDirection = defaultSort.order;
    await onSearch();
  }

  function buildSearchParams() {
    const params = {
      ...searchForm,
      tradeTimeStartTime: searchForm.tradeTimeRange?.[0],
      tradeTimeEndTime: searchForm.tradeTimeRange?.[1]
    };
    delete params.tradeTimeRange;
    return params;
  }

  async function exportAllExcel() {
    if (!searchForm.bookId) {
      message("请先选择账本", { type: "warning" });
      return;
    }
    loading.value = true;
    try {
      await exportBillExcelApi(buildSearchParams(), "账单.xlsx");
    } finally {
      loading.value = false;
    }
  }

  async function exportImportableExcel() {
    if (!searchForm.bookId) {
      message("请先选择账本", { type: "warning" });
      return;
    }
    loading.value = true;
    try {
      await exportBillImportExcelApi(buildSearchParams(), "账单_可导入.xlsx");
    } finally {
      loading.value = false;
    }
  }

  return {
    searchForm,
    dataList,
    columns,
    loading,
    pagination,
    defaultSort,
    billTypeOptions,
    billStatistics,
    onSearch,
    exportAllExcel,
    exportImportableExcel,
    handleDelete,
    handleSizeChange,
    handleCurrentChange,
    resetForm
  };
}
