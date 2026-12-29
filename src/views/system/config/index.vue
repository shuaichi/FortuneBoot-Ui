<script setup lang="ts">
import { ref } from "vue";
import { useHook } from "./utils/hook";
import { PureTableBar } from "@/components/RePureTableBar";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { ElMessageBox } from "element-plus";
import EditPen from "@iconify-icons/ep/edit-pen";
import Search from "@iconify-icons/ep/search";
import Refresh from "@iconify-icons/ep/refresh";
import AddFill from "@iconify-icons/ri/add-circle-line";
import Delete from "@iconify-icons/ep/delete";
import { useUserStoreHook } from "@/store/modules/user";
import { deleteSystemConfig } from "@/api/system/config";

import AddConfigForm from "@/views/system/config/add-config-form.vue";
import AvatarStorageCard from "@/views/system/config/avatar-storage-card.vue";
import { message } from "@/utils/message";

defineOptions({
  name: "SystemConfig"
});

const yesOrNoList = useUserStoreHook().dictionaryList["common.yesOrNo"];
const tableRef = ref();
const searchFormRef = ref();
const addDialogVisible = ref(false);

const {
  searchFormParams,
  pageLoading,
  columns,
  dataList,
  pagination,
  onSearch,
  resetForm,
  openDialog,
  handleRefresh,
  getList
} = useHook();

const handleDelete = async (row: any) => {
  try {
    await ElMessageBox.confirm(
      `确定删除参数 [${row.configName}] 吗？`,
      "提示",
      {
        type: "warning",
        confirmButtonText: "删除",
        cancelButtonText: "取消"
      }
    );

    await deleteSystemConfig(row.configId);
    message("操作成功", { type: "success" });
    await getList();
  } catch (err: any) {
    if (err === "cancel" || err === "close") {
      return;
    }
    if (err instanceof Error) {
      message(err.message || "操作失败", { type: "error" });
    }
  }
};
</script>

<template>
  <div class="main">
    <!-- 超管专属：用户头像数据库 BLOB / 安全磁盘双模存储策略与一键无损迁移 -->
    <AvatarStorageCard />

    <!-- 搜索表单 -->
    <el-form
      ref="searchFormRef"
      :inline="true"
      :model="searchFormParams"
      class="search-form bg-bg_color w-[99/100] pl-8 pt-[12px]"
    >
      <el-form-item label="参数名称：" prop="configName">
        <el-input
          v-model="searchFormParams.configName"
          placeholder="请输入参数名称"
          clearable
          class="!w-[200px]"
        />
      </el-form-item>
      <el-form-item label="参数键名：" prop="configKey">
        <el-input
          v-model="searchFormParams.configKey"
          placeholder="请输入参数键名"
          clearable
          class="!w-[200px]"
        />
      </el-form-item>
      <el-form-item label="允许修改：" prop="isAllowChange">
        <el-select
          v-model="searchFormParams.isAllowChange"
          placeholder="请选择"
          clearable
          class="!w-[180px]"
        >
          <el-option
            v-for="dict in yesOrNoList"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button
          type="primary"
          :icon="useRenderIcon(Search)"
          :loading="pageLoading"
          @click="onSearch"
        >
          搜索
        </el-button>
        <el-button
          :icon="useRenderIcon(Refresh)"
          @click="resetForm(searchFormRef, tableRef)"
        >
          重置
        </el-button>
      </el-form-item>
    </el-form>

    <!-- 表格区域 -->
    <PureTableBar title="参数列表" :columns="columns" @refresh="onSearch">
      <template #buttons>
        <el-button
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="addDialogVisible = true"
        >
          新增参数
        </el-button>
        <el-button
          type="warning"
          :icon="useRenderIcon(Refresh)"
          @click="handleRefresh()"
        >
          刷新缓存
        </el-button>
      </template>

      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          ref="tableRef"
          border
          align-whole="center"
          showOverflowTooltip
          table-layout="auto"
          :loading="pageLoading"
          :size="size"
          adaptive
          :data="dataList"
          :columns="dynamicColumns"
          :pagination="pagination"
          :paginationSmall="size === 'small'"
          :header-cell-style="{
            background: 'var(--el-table-row-hover-bg-color)',
            color: 'var(--el-text-color-primary)'
          }"
          @page-size-change="getList"
          @page-current-change="getList"
        >
          <template #operation="{ row }">
            <div class="btn-group">
              <el-button
                type="primary"
                plain
                size="small"
                :icon="useRenderIcon(EditPen)"
                @click="openDialog(row)"
              >
                修改
              </el-button>
              <el-button
                type="danger"
                plain
                size="small"
                :icon="useRenderIcon(Delete)"
                @click="handleDelete(row)"
              >
                删除
              </el-button>
            </div>
          </template>
        </pure-table>
      </template>
    </PureTableBar>

    <!-- 弹窗组件 -->
    <AddConfigForm v-model="addDialogVisible" @success="getList" />
  </div>
</template>

<style scoped lang="scss">
:deep(.el-dropdown-menu__item i) {
  margin: 0;
}

.search-form {
  :deep(.el-form-item) {
    margin-bottom: 12px;
  }
}

.btn-group {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
}
</style>
