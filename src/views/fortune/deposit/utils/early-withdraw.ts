import { ref } from "vue";
import dayjs from "dayjs";
import { message } from "@/utils/message";
import {
  earlyWithdraw,
  previewEarlyWithdraw,
  type EarlyWithdrawCommand,
  type EarlyWithdrawPreviewVo
} from "@/api/fortune/deposit";

/** 提前支取：试算与确认共用同一份参数，勾选变化重新试算（试算不落库） */
export function useEarlyWithdraw(bookId: number, depositId: number) {
  const loading = ref(false);
  const recover = ref(true);
  const preview = ref<EarlyWithdrawPreviewVo | null>(null);

  function command(): EarlyWithdrawCommand {
    return {
      bookId,
      depositId,
      withdrawDate: dayjs().format("YYYY-MM-DD"),
      recoverPaidInterest: recover.value
    };
  }

  async function loadPreview() {
    loading.value = true;
    try {
      const res = await previewEarlyWithdraw(command());
      preview.value = res.data as EarlyWithdrawPreviewVo;
    } catch (error: any) {
      message(error?.msg ?? "试算失败", { type: "error" });
    } finally {
      loading.value = false;
    }
  }

  async function setRecover(value: boolean) {
    recover.value = value;
    await loadPreview();
  }

  async function confirm(): Promise<boolean> {
    loading.value = true;
    try {
      await earlyWithdraw(command());
      message("提前支取成功", { type: "success" });
      return true;
    } catch (error: any) {
      message(error?.msg ?? "提前支取失败", { type: "error" });
      return false;
    } finally {
      loading.value = false;
    }
  }

  return { loading, recover, preview, loadPreview, setRecover, confirm };
}
