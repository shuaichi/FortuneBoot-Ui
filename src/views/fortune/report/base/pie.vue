<template>
  <div class="chart-container flex flex-col">
    <div class="chart-header flex flex-wrap justify-between items-center gap-2 mb-3">
      <h3 class="text-lg font-bold text-[var(--el-text-color-primary)]">
        {{ title || "数据统计" }}
      </h3>
      <div class="chart-actions flex items-center gap-2">
        <el-tooltip content="刷新数据">
          <el-button
            :icon="Refresh"
            circle
            size="small"
            class="!ml-0"
            @click="emit('refresh')"
          />
        </el-tooltip>
        <el-tooltip content="下载图表">
          <el-button
            :icon="Download"
            circle
            size="small"
            class="!ml-0"
            :disabled="!hasData || !showAmount"
            @click="downloadChart"
          />
        </el-tooltip>
        <el-dropdown @command="handleViewChange">
          <el-button size="small" class="!ml-0">
            图表视图
            <el-icon class="el-icon--right"><arrow-down /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="pie">饼图</el-dropdown-item>
              <el-dropdown-item command="rose">玫瑰图</el-dropdown-item>
              <el-dropdown-item command="table">表格视图</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </div>

    <div v-if="$slots['sub-header']" class="mb-3 shrink-0">
      <slot name="sub-header" />
    </div>

    <div v-if="loading" class="chart-state flex-1 min-h-0">
      <el-skeleton :rows="6" animated />
    </div>
    <div v-else-if="error" class="chart-state flex-1 min-h-0">
      <el-empty description="加载失败">
        <el-button type="primary" class="!ml-0" @click="emit('refresh')">
          重试
        </el-button>
      </el-empty>
    </div>
    <div v-else-if="!hasData" class="chart-state flex-1 min-h-0">
      <el-empty description="暂无数据" />
    </div>
    <div
      v-else-if="currentView === 'table'"
      class="table-view flex-1 min-h-0"
    >
      <el-table
        :data="tableData"
        border
        stripe
        :row-class-name="resolveTableRowClass"
        @row-click="handleItemDrilldown"
      >
        <el-table-column prop="name" label="名称" min-width="180">
          <template #default="{ row }">
            <div class="flex items-center gap-1.5">
              <span class="font-medium">{{ row.name }}</span>
              <el-tag
                v-if="row.isDirectSelf"
                size="small"
                type="info"
                effect="plain"
              >
                本级直记
              </el-tag>
              <el-tag
                v-if="row.drillable"
                size="small"
                type="primary"
                effect="plain"
              >
                点击下钻 ▸
              </el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="value" label="净金额" min-width="140">
          <template #default="scope">
            <span class="font-mono">{{
              formatCurrency(scope.row.value)
            }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="percent" label="占比" width="120">
          <template #default="scope">{{ scope.row.percent }}%</template>
        </el-table-column>
      </el-table>
    </div>
    <div v-else class="pie-split-body flex-1 min-h-0">
      <div ref="chartRef" class="pie-chart" />
      <div
        class="pie-rank-panel border-t lg:border-t-0 lg:border-l border-[var(--el-border-color-lighter)] pt-3 lg:pt-0 lg:pl-4 overflow-y-auto"
      >
        <div
          class="flex items-center justify-between text-xs text-[var(--el-text-color-secondary)] mb-2 px-1"
        >
          <span>排行明细（共 {{ tableData.length }} 项）</span>
          <span class="font-mono">
            合计 {{ formatCurrency(totalAmount) }}
          </span>
        </div>
        <div class="flex flex-col gap-1.5">
          <div
            v-for="(row, idx) in tableData"
            :key="`${row.id ?? 'name'}-${row.name}-${idx}`"
            class="pie-rank-row rounded-md px-2.5 py-2 border border-transparent transition-colors"
            :class="
              row.drillable
                ? 'cursor-pointer hover:bg-[var(--el-fill-color-light)] hover:border-[var(--el-color-primary-light-5)]'
                : 'bg-[var(--el-fill-color-lighter)]/50'
            "
            :data-drillable="row.drillable ? 'true' : 'false'"
            @click="handleItemDrilldown(row)"
          >
            <div class="flex items-center justify-between gap-2 text-sm">
              <div class="flex items-center gap-1.5 min-w-0">
                <span
                  class="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                  :style="{
                    backgroundColor: paletteColors[idx] || '#409eff'
                  }"
                />
                <span class="truncate font-medium" :title="row.name">
                  {{ row.name }}
                </span>
                <el-tag
                  v-if="row.drillable"
                  size="small"
                  type="primary"
                  effect="plain"
                  class="shrink-0"
                >
                  下钻 ▸
                </el-tag>
              </div>
              <div class="flex items-center gap-2 shrink-0 font-mono text-xs">
                <span
                  class="font-semibold text-sm text-[var(--el-text-color-primary)]"
                >
                  {{ formatCurrency(row.value) }}
                </span>
                <span class="text-[var(--el-text-color-secondary)] w-14 text-right">
                  {{ row.percent }}%
                </span>
              </div>
            </div>
            <div
              class="mt-1.5 h-1.5 w-full rounded-full bg-[var(--el-fill-color)] overflow-hidden"
            >
              <div
                class="h-full rounded-full transition-all duration-300"
                :style="{
                  width: `${Math.min(100, Math.max(0, Number(row.percent)))}%`,
                  backgroundColor: paletteColors[idx] || '#409eff'
                }"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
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
import { ArrowDown, Download, Refresh } from "@element-plus/icons-vue";
import * as echarts from "echarts";
import Decimal from "decimal.js";
import { useFinanceColor } from "@/views/fortune/statistics/base/constants";
import { finalizeSafePieItems } from "../utils/hierarchy-drilldown";

export interface ChartPieItem {
  id?: number | null;
  name: string;
  value: number;
  chartValue?: number;
  percent?: number | string;
  drillable?: boolean;
  isDirectSelf?: boolean;
}

const props = withDefaults(
  defineProps<{
    data: ChartPieItem[];
    title?: string;
    currency?: string;
    loading?: boolean;
    error?: boolean;
    semantic?: "expense" | "income" | "neutral";
    showAmount?: boolean;
  }>(),
  {
    title: "",
    currency: "CNY",
    loading: false,
    error: false,
    semantic: "neutral",
    showAmount: true
  }
);
const emit = defineEmits<{
  refresh: [];
  drilldown: [item: ChartPieItem];
}>();
const chartRef = ref<HTMLElement | null>(null);
const currentView = ref<"pie" | "rose" | "table">("pie");
const { incomePalette, expensePalette } = useFinanceColor();
let chartInstance: echarts.ECharts | null = null;

const hasData = computed(() => props.data.length > 0);

const safeSummary = computed(() =>
  finalizeSafePieItems(
    props.data.map(item => ({
      id: item.id ?? null,
      name: item.name,
      value: new Decimal(
        Number.isFinite(Number(item.value)) ? String(item.value) : "0"
      ),
      drillable: Boolean(item.drillable),
      isDirectSelf: Boolean(item.isDirectSelf)
    }))
  )
);

const tableData = computed(() => safeSummary.value.items);
const totalAmount = computed(() => safeSummary.value.totalNetAmount);
const paletteColors = computed(() => generateColors(tableData.value.length));

function formatCurrency(value: number) {
  if (!props.showAmount) return "****";
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: props.currency,
    minimumFractionDigits: 2
  }).format(value);
}

function resolveTableRowClass({ row }: { row: ChartPieItem }) {
  return row.drillable ? "cursor-pointer" : "";
}

function handleItemDrilldown(item: ChartPieItem) {
  if (!item?.drillable) return;
  emit("drilldown", item);
}

function disposeChart() {
  if (chartInstance) {
    chartInstance.off("click");
    chartInstance.dispose();
    chartInstance = null;
  }
}

function generateColors(count: number): string[] {
  const semanticColors =
    props.semantic === "expense"
      ? expensePalette.value
      : props.semantic === "income"
        ? incomePalette.value
        : ["#83BFF6", "#66E2DA", "#FFB980", "#8D98B3", "#9A7FD1"];
  return Array.from(
    { length: count },
    (_, index) => semanticColors[index % semanticColors.length]
  );
}

function bindChartClick() {
  if (!chartInstance) return;
  chartInstance.off("click");
  chartInstance.on("click", (params: any) => {
    const clicked = params?.data as ChartPieItem | undefined;
    if (clicked?.drillable) {
      emit("drilldown", clicked);
    }
  });
}

function updateChart() {
  if (!chartInstance) return;
  const isRoseChart = currentView.value === "rose";
  const seriesData = tableData.value.map(row => ({
    ...row,
    rawValue: row.value,
    value: row.chartValue
  }));
  const isDark =
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("dark");

  chartInstance.setOption(
    {
      tooltip: {
        trigger: "item",
        formatter: ({
          data
        }: {
          data: ChartPieItem & { rawValue?: number; percent?: string };
        }) => {
          const realVal = data.rawValue ?? data.value;
          const drillTip = data.drillable
            ? '<br/><span style="color:#409eff">点击可下钻查看子级明细</span>'
            : "";
          return `${data.name}<br/>净金额: ${formatCurrency(realVal)}<br/>占比: ${data.percent}%${drillTip}`;
        }
      },
      legend: {
        show: false
      },
      color: paletteColors.value,
      series: [
        {
          name: props.title || "数据统计",
          type: "pie",
          radius: isRoseChart ? ["22%", "74%"] : ["42%", "74%"],
          center: ["50%", "50%"],
          roseType: isRoseChart ? "area" : undefined,
          avoidLabelOverlap: true,
          cursor: seriesData.some(it => it.drillable) ? "pointer" : "default",
          itemStyle: {
            borderRadius: 8,
            borderColor: isDark ? "#1d1e1f" : "#fff",
            borderWidth: 2
          },
          label: {
            show: true,
            formatter: ({ percent }: { percent: number }) =>
              percent >= 3 ? `${percent.toFixed(0)}%` : "",
            position: "inner"
          },
          data: seriesData
        }
      ],
      graphic: [
        {
          type: "group",
          left: "center",
          top: "48%",
          children: [
            {
              type: "text",
              z: 100,
              style: {
                text: formatCurrency(totalAmount.value),
                fontSize: 18,
                fontWeight: "bold",
                textAlign: "center",
                fill: isDark ? "#e5eaf3" : "#303133"
              }
            }
          ]
        }
      ]
    },
    true
  );
  bindChartClick();
}

async function renderChart() {
  if (
    props.loading ||
    props.error ||
    !hasData.value ||
    currentView.value === "table"
  ) {
    disposeChart();
    return;
  }
  await nextTick();
  if (!chartRef.value) return;
  if (!chartInstance) {
    chartInstance = echarts.init(chartRef.value);
  }
  updateChart();
  chartInstance.resize();
}

function handleViewChange(view: "pie" | "rose" | "table") {
  currentView.value = view;
}

function handleResize() {
  chartInstance?.resize();
}

function downloadChart() {
  if (!hasData.value) return;
  if (currentView.value === "table") {
    const csvContent = `data:text/csv;charset=utf-8,名称,净金额,占比\n${tableData.value
      .map(row => `${row.name},${row.value},${row.percent}%`)
      .join("\n")}`;
    const link = document.createElement("a");
    link.href = encodeURI(csvContent);
    link.download = `${props.title || "数据统计"}.csv`;
    link.click();
    return;
  }
  if (!chartInstance) return;
  const link = document.createElement("a");
  link.download = `${props.title || "数据统计"}.png`;
  link.href = chartInstance.getDataURL({
    pixelRatio: 2,
    backgroundColor: "#fff"
  });
  link.click();
}

watch(
  () => [
    props.data,
    props.loading,
    props.error,
    props.semantic,
    props.showAmount,
    currentView.value,
    incomePalette.value,
    expensePalette.value
  ],
  renderChart,
  { deep: true, immediate: true }
);
onMounted(() => window.addEventListener("resize", handleResize));
onBeforeUnmount(() => {
  window.removeEventListener("resize", handleResize);
  disposeChart();
});

defineExpose({
  tableData,
  totalAmount,
  handleItemDrilldown
});
</script>

<style scoped>
.chart-container {
  position: relative;
  width: 100%;
  height: 83vh;
  padding: 16px;
  background-color: var(--el-bg-color, #fff);
  border-radius: 4px;
}

.pie-split-body {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(260px, 0.85fr);
  gap: 16px;
  width: 100%;
}

.pie-chart {
  width: 100%;
  height: 100%;
  min-height: 280px;
}

.pie-rank-panel {
  height: 100%;
}

.table-view {
  width: 100%;
  overflow: auto;
}

.chart-state {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
}

@media (width <= 992px) {
  .pie-split-body {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(260px, 1fr) minmax(180px, auto);
  }
}
</style>
