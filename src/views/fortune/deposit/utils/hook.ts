import { computed, reactive, ref } from "vue";
import { message } from "@/utils/message";
import { getEnableBookList } from "@/api/fortune/book";
import { getDefaultGroupId } from "@/api/fortune/group";
import {
  confirmInstallment,
  DEPOSIT_STATUS,
  DEPOSIT_STATUS_LABELS,
  exportDepositHuman,
  exportDepositMachine,
  getDepositPage,
  getDepositReminders,
  type DepositDetailVo,
  type DepositListVo,
  type DepositQuery,
  type DepositReminderVo
} from "@/api/fortune/deposit";

/** 金额两位小数（后端已是 number，展示统一格式） */
export function formatMoney(value?: number | null): string {
  if (value == null) return "0.00";
  return Number(value).toFixed(2);
}

/** 状态 tag 类型（存续 green / 结清 info / 支取 warning） */
export function statusTagType(status: number): string {
  if (status === DEPOSIT_STATUS.ACTIVE) return "success";
  if (status === DEPOSIT_STATUS.MATURED) return "info";
  if (status === DEPOSIT_STATUS.EARLY_WITHDRAWN) return "warning";
  return "info";
}

export function useDepositListHook() {
  const loading = ref(false);
  const dataList = ref<DepositListVo[]>([]);
  const reminders = ref<DepositReminderVo[]>([]);
  const bookOptions = ref<Array<{ bookId: number; bookName: string }>>([]);
  const pagination = reactive({
    total: 0,
    pageSize: 10,
    pageSizes: [10, 20, 50, 100],
    currentPage: 1
  });
  const searchForm = reactive<DepositQuery>({
    bookId: undefined as unknown as number,
    status: undefined,
    pageNum: 1,
    pageSize: 10
  });

  const statusOptions = computed(() =>
    Object.entries(DEPOSIT_STATUS_LABELS).map(([value, label]) => ({
      value: Number(value),
      label
    }))
  );

  async function initBooks() {
    try {
      const groupRes = await getDefaultGroupId();
      const groupId = groupRes.data;
      const bookRes = await getEnableBookList(groupId);
      bookOptions.value = bookRes.data ?? [];
      if (!searchForm.bookId && bookOptions.value.length) {
        // 优先默认账本；BookVo 无 defaultBookId 时用第一本
        searchForm.bookId = bookOptions.value[0].bookId;
      }
      await refresh();
    } catch {
      message("加载账本失败", { type: "error" });
    }
  }

  async function refresh() {
    if (!searchForm.bookId) return;
    loading.value = true;
    try {
      searchForm.pageNum = pagination.currentPage;
      searchForm.pageSize = pagination.pageSize;
      const [pageRes, reminderRes] = await Promise.all([
        getDepositPage(searchForm),
        getDepositReminders(searchForm.bookId)
      ]);
      dataList.value = pageRes.data?.rows ?? [];
      pagination.total = pageRes.data?.total ?? 0;
      reminders.value = reminderRes.data ?? [];
    } finally {
      loading.value = false;
    }
  }

  function onSearch() {
    pagination.currentPage = 1;
    searchForm.pageNum = 1;
    void refresh();
  }

  function handleSizeChange(size: number) {
    pagination.pageSize = size;
    pagination.currentPage = 1;
    void refresh();
  }

  function handleCurrentChange(page: number) {
    pagination.currentPage = page;
    void refresh();
  }

  /** 确认到账：提醒条与详情共用；成功刷新列表+提醒，失败报错后同样刷新 */
  async function confirm(item: {
    depositId: number;
    installmentId: number;
    bookId?: number;
  }): Promise<boolean> {
    try {
      await confirmInstallment({
        bookId: item.bookId ?? searchForm.bookId,
        depositId: item.depositId,
        installmentId: item.installmentId
      });
      message("确认到账成功", { type: "success" });
      await refresh();
      return true;
    } catch (error: any) {
      message(error?.msg ?? "确认失败", { type: "error" });
      await refresh();
      return false;
    }
  }

  function exportHuman() {
    if (searchForm.bookId) exportDepositHuman(searchForm.bookId);
  }

  function exportMachine() {
    if (searchForm.bookId) exportDepositMachine(searchForm.bookId);
  }

  return {
    loading,
    dataList,
    reminders,
    bookOptions,
    pagination,
    searchForm,
    statusOptions,
    initBooks,
    refresh,
    onSearch,
    handleSizeChange,
    handleCurrentChange,
    confirm,
    exportHuman,
    exportMachine,
    formatMoney,
    statusTagType
  };
}

export type DepositDetail = DepositDetailVo;
