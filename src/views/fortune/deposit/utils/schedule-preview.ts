import { ref } from "vue";
import {
  previewSchedule,
  type PreviewScheduleCommand,
  type SchedulePreviewVo
} from "@/api/fortune/deposit";

/** 派息计划预览：数字一律来自后端（与建单同内核），前端不自行计算。 */
export function useSchedulePreview(delay = 300) {
  const preview = ref<SchedulePreviewVo | null>(null);
  const loading = ref(false);
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: PreviewScheduleCommand | null = null;
  let pendingValid = false;

  async function fire(command: PreviewScheduleCommand, mySeq: number) {
    loading.value = true;
    try {
      const res = await previewSchedule(command);
      // 过期响应丢弃：只采纳最后一次请求的序号
      if (mySeq === seq) {
        preview.value = (res.data as SchedulePreviewVo) ?? null;
      }
    } finally {
      if (mySeq === seq) loading.value = false;
    }
  }

  function update(values: PreviewScheduleCommand, valid: boolean) {
    seq += 1;
    pending = { ...values };
    pendingValid = valid;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!valid) {
      preview.value = null;
      return;
    }
    const mySeq = seq;
    timer = setTimeout(() => {
      timer = null;
      if (pendingValid && pending) void fire(pending, mySeq);
    }, delay);
  }

  /** 测试/立即触发用：取消防抖并按当前参数发一次请求 */
  async function flush() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (pendingValid && pending) await fire(pending, seq);
  }

  function dispose() {
    if (timer) clearTimeout(timer);
    timer = null;
    seq += 1;
  }

  return { preview, loading, update, flush, dispose };
}
