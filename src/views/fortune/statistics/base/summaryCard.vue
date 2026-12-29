<template>
  <el-card
    class="summary-card"
    :style="{ '--accent': accentColor, '--accent-solid': solidColor }"
  >
    <div class="summary-icon">
      <el-icon>
        <component :is="icon" />
      </el-icon>
    </div>
    <div class="summary-content">
      <div class="summary-label">{{ label }}</div>
      <div class="summary-value">
        <span>{{ displayValue }}</span>
        <span
          v-if="
            showAmount !== false && ringRate !== undefined && ringRate !== null
          "
          class="summary-ring"
          :class="ringClass"
        >
          {{ ringText }}
        </span>
      </div>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { computed, type Component } from "vue";

/**
 * 统计汇总指标卡片：
 * 【工程约束 / 防误报】严格区分数字前景文本色（`accent` / `foreground`）与实心圆形图标背景色（`solidFill`），
 * 确保暗黑模式下数字使用提亮前景色（如 `#FF6961` / `#34D364` / `#60A5FA` / `#FFB340`），
 * 而实心圆底始终使用深实心色（如 `#C91F16` / `#157330` / `#0A60DB` / `#9A5200`）配 `#FFFFFF` 白色图标维持 WCAG AA+ 高对比度。
 */
const props = defineProps<{
  label: string;
  value: number | string;
  icon: Component;
  /** 数字文本前景色（foreground） */
  accent?: string;
  /** 实心圆形图标底色（solidFill），未传时默认跟随 accent 或焦点蓝实心色 */
  solidFill?: string;
  currency?: string;
  /** 环比百分比，正数上升 */
  ringRate?: number;
  /** 直接展示文本时置 true，不做货币格式化 */
  plain?: boolean;
  /** 是否显示金额 */
  showAmount?: boolean;
}>();

const accentColor = computed(() => props.accent || "var(--fortune-focus-blue)");
const solidColor = computed(
  () => props.solidFill || props.accent || "var(--fortune-focus-blue-solid)"
);

const displayValue = computed(() => {
  if (props.plain || typeof props.value === "string") {
    return props.value;
  }
  if (props.showAmount === false) return "****";
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: props.currency || "CNY",
    minimumFractionDigits: 2
  }).format(props.value);
});

const ringClass = computed(() =>
  (props.ringRate ?? 0) >= 0 ? "is-up" : "is-down"
);

const ringText = computed(() => {
  const rate = props.ringRate ?? 0;
  const arrow = rate >= 0 ? "↑" : "↓";
  return `${arrow}${Math.abs(rate)}%`;
});
</script>

<style scoped lang="scss">
.summary-card {
  display: flex;
  align-items: center;
  padding: 20px;
  border-radius: 8px;
  transition: transform 0.3s;

  &:hover {
    transform: translateY(-5px);
  }

  :deep(.el-card__body) {
    display: flex;
    flex: 1;
    align-items: center;
  }

  .summary-icon {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 60px;
    height: 60px;
    margin-right: 16px;
    background-color: var(--accent-solid);
    border-radius: 50%;

    .el-icon {
      font-size: 24px;
      color: #fff;
    }
  }

  .summary-content {
    flex: 1;
    min-width: 0;

    .summary-label {
      margin-bottom: 8px;
      font-size: 14px;
      color: var(--fortune-slate-color, var(--el-text-color-secondary));
    }

    .summary-value {
      display: flex;
      align-items: baseline;
      font-size: 24px;
      font-weight: 600;
      color: var(--accent);

      .summary-ring {
        margin-left: 8px;
        font-size: 13px;
        font-weight: 500;

        &.is-up {
          color: var(--fortune-income-color);
        }

        &.is-down {
          color: var(--fortune-expense-color);
        }
      }
    }
  }
}
</style>
