<template>
  <el-form-item class="fortune-search-buttons">
    <el-button
      type="primary"
      :icon="useRenderIcon(Search)"
      :loading="loading"
      @click="emit('search')"
    >
      搜索
    </el-button>
    <el-button :icon="useRenderIcon(Refresh)" @click="emit('reset')">
      重置
    </el-button>
    <el-button
      v-if="isExpandable"
      v-show="showExpand"
      link
      type="primary"
      class="fortune-expand-toggle"
      @click="handleToggle"
    >
      <span>{{ expanded ? "收起" : "展开" }}</span>
      <el-icon class="ml-0.5">
        <ArrowUp v-if="expanded" />
        <ArrowDown v-else />
      </el-icon>
    </el-button>
  </el-form-item>
</template>

<script setup lang="ts">
import { computed, nextTick } from "vue";
import { ArrowDown, ArrowUp } from "@element-plus/icons-vue";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import Search from "@iconify-icons/ep/search";
import Refresh from "@iconify-icons/ep/refresh";

defineOptions({
  name: "FortuneSearchActions"
});

const props = withDefaults(
  defineProps<{
    /** 搜索加载态 */
    loading?: boolean;
    /** 当前展开状态（传入 v-model:expanded 时自动启用展开按钮） */
    expanded?: boolean;
    /** 是否启用展开/收起能力（固定少于等于首行容量的短表单可置 false） */
    expandable?: boolean;
    /** 当前视口宽度下是否确实存在被隐藏的筛选项（绑定 useResponsiveForm().canExpand） */
    showExpand?: boolean;
  }>(),
  {
    loading: false,
    expanded: undefined,
    expandable: undefined,
    showExpand: true
  }
);

const emit = defineEmits<{
  search: [];
  reset: [];
  "update:expanded": [val: boolean];
}>();

const isExpandable = computed(() => {
  if (typeof props.expandable === "boolean") return props.expandable;
  return typeof props.expanded === "boolean";
});

async function handleToggle() {
  const nextVal = !props.expanded;
  emit("update:expanded", nextVal);
  await nextTick();
  if (typeof document !== "undefined") {
    const appScrollWrap = document.querySelector<HTMLElement>(
      ".app-main > .el-scrollbar > .el-scrollbar__wrap"
    );
    if (appScrollWrap && appScrollWrap.scrollTop > 0) {
      appScrollWrap.scrollTop = 0;
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("resize"));
  }
}
</script>
