import { ref, computed, nextTick, unref, type MaybeRef } from "vue";
import { useWindowSize } from "@vueuse/core";

/**
 * Fortune 搜索表单响应式折叠与单屏自适应表格联动 Hook。
 *
 * 【工程约束 / 防误报】：
 * 1. `totalCount` 传入当前表单可折叠筛选项总数后，`canExpand` 会根据当前窗口宽度下的首行容量 `defaultCount`
 *    自动计算是否真的存在被折叠项，彻底消除在宽屏下所有筛选项已全部可见却仍显示无效「展开」按钮的问题。
 * 2. 切换 `expanded` 后主动派发 `window` `resize` 事件，配合 `PureTableBar` 的 `ResizeObserver`
 *    让下方 `adaptive` 表格实时收缩高度，保证底部分页栏始终停留在单屏原位。
 */
export function useResponsiveForm(
  totalCount?: MaybeRef<number>,
  baseCount: MaybeRef<number> = 3
) {
  const expanded = ref(false);
  const { width } = useWindowSize();

  const defaultCount = computed(() => {
    let count = unref(baseCount);
    if (width.value <= 1280) {
      count = Math.max(1, count - 1); // 窄屏 3 列网格：默认展示 2 个筛选项 + 按钮列
    } else if (width.value >= 1921) {
      count += 1; // 超宽屏 5 列网格：默认展示 4 个筛选项 + 按钮列
    }
    return count;
  });

  const canExpand = computed(() => {
    const total = unref(totalCount);
    if (typeof total !== "number") return true;
    return total > defaultCount.value;
  });

  const visibleCount = computed(() =>
    expanded.value ? 100 : defaultCount.value
  );

  function isVisible(idx: number) {
    return idx < visibleCount.value;
  }

  async function toggleExpand() {
    expanded.value = !expanded.value;
    await nextTick();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("resize"));
    }
  }

  return {
    width,
    expanded,
    defaultCount,
    canExpand,
    isVisible,
    toggleExpand
  };
}
