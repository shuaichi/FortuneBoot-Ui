<template>
  <div ref="containerRef" class="chart-container">
    <div v-if="loading" class="loading-state">
      <el-skeleton :rows="5" animated />
    </div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="!hasData" class="empty-state">
      <el-empty description="暂无资产账户" />
    </div>
    <div
      v-show="!loading && !error && hasData"
      ref="chartRef"
      class="pie-chart"
    />
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch
} from "vue";
import * as echarts from "echarts";
import { getTotalAssets, type PieVo } from "@/api/fortune/include";
import { sumBy } from "@/utils/decimal";
import { useFinanceColor } from "@/utils/financeColor";

interface PieChartData {
  name: string;
  value: number;
}

/** 组件name最好和菜单表中的router_name一致 */
defineOptions({
  name: "TotalAssetsPie"
});

/**
 * 首页「资产账户」环形饼图：
 * 【工程约束 / 防误报】
 * 1. 严禁在 `loading.value === true` 且 `v-if` 卸载 `chartRef` 时调用 `initChart()`，否则 `chartRef.value === null`
 *    会触发静默提前返回，并在 `finally { loading = false }` 后留下永久空白卡片。此处采用 `v-show` 保活画布容器，
 *    且在 `loading.value = false` 并 `await nextTick()` 后再初始化/刷新 ECharts。
 * 2. 图表配色统一读取当前主题 CSS 变量并监听 `isDark` 自动重绘，杜绝旧版 Element Plus 默认色与浅色背景硬编码。
 */
const props = withDefaults(
  defineProps<{
    groupId: number;
    showAmount: boolean;
    currency?: string;
  }>(),
  {
    currency: "CNY"
  }
);

const { isDark, focusBlueColor } = useFinanceColor();

const containerRef = ref<HTMLElement | null>(null);
const chartRef = ref<HTMLElement | null>(null);
const loading = ref(true);
const error = ref<string | null>(null);
const chartData = ref<PieChartData[]>([]);

let chartInstance: echarts.ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;
let selectedLegend: Record<string, boolean> = {};
let requestId = 0;

const hasData = computed(() => chartData.value.length > 0);

function readCssVar(name: string, fallback: string): string {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return fallback;
  }
  const value = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return value || fallback;
}

function resolveThemeColors() {
  const dark = isDark.value;
  return {
    textPrimary: readCssVar(
      "--el-text-color-primary",
      dark ? "#E5EAF3" : "#303133"
    ),
    textSecondary: readCssVar(
      "--el-text-color-regular",
      dark ? "#CFD3DC" : "#606266"
    ),
    surfaceBg: readCssVar(
      "--el-card-bg-color",
      readCssVar("--el-bg-color", dark ? "#141414" : "#FFFFFF")
    ),
    pageIconActive: readCssVar("--fortune-focus-blue", focusBlueColor.value),
    pageIconInactive: readCssVar(
      "--el-text-color-disabled",
      dark ? "#6C6E72" : "#C0C4CC"
    )
  };
}

function formatCurrencyValue(value: number): string {
  const currencyCode = (props.currency || "CNY").trim().toUpperCase();
  try {
    return new Intl.NumberFormat("zh-CN", {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: 2
    }).format(value);
  } catch {
    return `${currencyCode} ${value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  }
}

function formatAmount(value: number): string {
  return props.showAmount ? formatCurrencyValue(value) : "****";
}

function getSelectedTotal(selected: Record<string, boolean>): number {
  return sumBy(
    chartData.value.filter(item => selected[item.name] !== false),
    "value"
  );
}

function createChartOption(totalValue: number): echarts.EChartsOption {
  const colors = resolveThemeColors();
  const isCompact = typeof window !== "undefined" && window.innerWidth < 768;

  const option = {
    tooltip: {
      trigger: "item",
      formatter: (params: { data: PieChartData; percent: number }) =>
        `${params.data.name}<br/>金额: ${formatAmount(params.data.value)}<br/>占比: ${params.percent}%`
    },
    legend: {
      selected: selectedLegend,
      orient: "vertical",
      right: 10,
      top: 20,
      bottom: 20,
      type: "scroll",
      textStyle: { color: colors.textSecondary },
      pageIconColor: colors.pageIconActive,
      pageIconInactiveColor: colors.pageIconInactive,
      pageTextStyle: { color: colors.textSecondary },
      formatter: (name: string) => {
        const item = chartData.value.find(data => data.name === name);
        return item ? `${name} ${formatAmount(item.value)}` : name;
      }
    },
    graphic: [
      {
        type: "group",
        left: "center",
        top: "center",
        children: [
          {
            type: "text",
            style: {
              text: formatAmount(totalValue),
              fontSize: isCompact ? 18 : 22,
              fontWeight: "bold",
              fill: colors.textPrimary,
              textAlign: "center",
              textVerticalAlign: "middle"
            },
            left: "center",
            top: "center",
            z: 100
          }
        ],
        z: 100
      }
    ],
    series: [
      {
        type: "pie",
        radius: ["57%", "90%"],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: colors.surfaceBg,
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: (params: { percent: number }) => `${params.percent}%`,
          fontSize: 12,
          color: colors.textSecondary,
          fontWeight: "bold"
        },
        labelLine: { show: true, length: 10, length2: 15 },
        emphasis: { label: { show: true, fontSize: 18 } },
        data: chartData.value
      }
    ]
  };
  return option as echarts.EChartsOption;
}

function updateChart(totalValue = getSelectedTotal(selectedLegend)) {
  if (!hasData.value) return;
  if (!chartInstance) {
    initChart();
    return;
  }
  chartInstance.setOption(createChartOption(totalValue), true);
}

function initChart() {
  if (!chartRef.value || !hasData.value) return;
  chartInstance?.dispose();
  chartInstance = echarts.init(chartRef.value);
  chartInstance.on(
    "legendselectchanged",
    (params: { selected: Record<string, boolean> }) => {
      selectedLegend = params.selected;
      updateChart();
    }
  );
  chartInstance.setOption(
    createChartOption(getSelectedTotal(selectedLegend)),
    true
  );
  chartInstance.resize();
}

async function fetchData() {
  if (!props.groupId) {
    chartData.value = [];
    loading.value = false;
    return;
  }
  const currentRequestId = ++requestId;
  loading.value = true;
  error.value = null;
  try {
    const res = await getTotalAssets(props.groupId);
    if (currentRequestId !== requestId) return;
    const sorted = [...(res?.data || [])]
      .map((item: PieVo) => ({
        name: item.name,
        value: Number(item.value) || 0
      }))
      .sort((a, b) => b.value - a.value);
    chartData.value = sorted;
    selectedLegend = Object.fromEntries(sorted.map(item => [item.name, true]));
    loading.value = false;
    await nextTick();
    if (currentRequestId !== requestId) return;
    if (sorted.length > 0) {
      initChart();
    } else {
      chartInstance?.dispose();
      chartInstance = null;
    }
  } catch {
    if (currentRequestId === requestId) {
      error.value = "加载失败";
      loading.value = false;
      chartInstance?.dispose();
      chartInstance = null;
    }
  }
}

function handleResize() {
  chartInstance?.resize();
}

watch(
  () => props.groupId,
  () => {
    fetchData();
  }
);

watch(
  () => [props.showAmount, props.currency, isDark.value],
  async () => {
    if (loading.value || error.value || !hasData.value) return;
    await nextTick();
    updateChart();
  }
);

onMounted(() => {
  window.addEventListener("resize", handleResize);
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(() => {
      chartInstance?.resize();
    });
    if (containerRef.value) {
      resizeObserver.observe(containerRef.value);
    }
  }
  fetchData();
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", handleResize);
  resizeObserver?.disconnect();
  resizeObserver = null;
  chartInstance?.dispose();
  chartInstance = null;
});
</script>

<style scoped>
@media (width <= 768px) {
  .chart-container,
  .pie-chart {
    min-height: 350px;
  }
}

@media (width <= 480px) {
  .chart-container,
  .pie-chart {
    min-height: 320px;
  }
}

.chart-container,
.pie-chart,
.loading-state,
.empty-state,
.error {
  width: 100%;
  height: 100%;
}

.chart-container {
  position: relative;
  min-height: 300px;
}

.loading-state {
  padding: 16px;
}

.empty-state,
.error {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 280px;
}

.error {
  color: var(--el-color-danger);
}
</style>
