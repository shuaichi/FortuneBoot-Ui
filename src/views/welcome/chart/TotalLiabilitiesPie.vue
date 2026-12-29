<template>
  <div ref="containerRef" class="chart-container">
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else-if="!hasData" class="empty-state">
      <el-empty description="暂无负债账户" />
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
import { getTotalLiabilities, type PieVo } from "@/api/fortune/include";
import { sumBy } from "@/utils/decimal";
import { useFinanceColor } from "@/utils/financeColor";

interface PieChartData {
  name: string;
  value: number;
  percent?: number;
}

/** 组件name最好和菜单表中的router_name一致 */
defineOptions({
  name: "TotalLiabilitiesPie"
});

const props = withDefaults(
  defineProps<{
    groupId: number;
    currency?: string;
    showAmount?: boolean;
  }>(),
  {
    currency: "CNY",
    showAmount: true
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

function formatAmount(value: number): string {
  if (!props.showAmount) return "****";
  const currencyCode = (props.currency || "CNY").trim().toUpperCase();
  try {
    return new Intl.NumberFormat("zh-CN", {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: 2
    }).format(value);
  } catch {
    return `${currencyCode} ${value.toLocaleString("en-US")}`;
  }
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

  return {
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
      animation: true,
      animationDurationUpdate: 800,
      formatter: (name: string) => {
        const item = chartData.value.find(d => d.name === name);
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
        labelLine: {
          show: true,
          length: 10,
          length2: 15
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 18
          }
        },
        data: chartData.value
      }
    ]
  } as echarts.EChartsOption;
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

const fetchData = async () => {
  if (!props.groupId) {
    chartData.value = [];
    loading.value = false;
    return;
  }
  const currentRequestId = ++requestId;
  loading.value = true;
  error.value = null;
  try {
    const res = await getTotalLiabilities(props.groupId);
    if (currentRequestId !== requestId) return;
    const sorted = [...(res?.data || [])]
      .map((item: PieVo) => ({
        value: Math.abs(Number(item.value) || 0),
        name: item.name,
        percent: item.percent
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
};

const refresh = async () => {
  await fetchData();
};
defineExpose({ refresh });

const handleResize = () => {
  chartInstance?.resize();
};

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
  if (props.groupId) {
    fetchData();
  }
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

.chart-container {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 300px;
  overflow: hidden;
}

.pie-chart {
  width: 100%;
  height: 100%;
  min-height: 300px;
}

.loading,
.empty-state,
.error {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 280px;
  font-size: 16px;
  color: var(--el-text-color-secondary);
}

.error {
  color: var(--el-color-danger);
}
</style>
