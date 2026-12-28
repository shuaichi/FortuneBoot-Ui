<template>
  <div class="main">
    <el-form
      ref="formRef"
      :inline="true"
      :model="searchForm"
      class="search-form bg-bg_color w-[99/100] pl-8 pr-8 pt-[12px] fortune-grid-form"
    >
      <el-form-item v-show="isVisible(0)" label="所属分组：" prop="groupId">
        <el-select
          v-model="searchForm.groupId"
          placeholder="请选择分组"
          filterable
        >
          <el-option
            v-for="item in groupOptions"
            :key="item.groupId"
            :label="item.groupName"
            :value="item.groupId"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(1)" label="所属账本：" prop="bookId">
        <el-select
          v-model="searchForm.bookId"
          placeholder="请选择账本"
          filterable
        >
          <el-option
            v-for="item in bookOptions"
            :key="item.bookId"
            :label="item.bookName"
            :value="item.bookId"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-show="isVisible(2)" label="物品名称：" prop="goodsName">
        <el-input
          v-model="searchForm.goodsName"
          placeholder="支持按名称模糊搜索"
          clearable
          @keyup.enter="onSearch"
        />
      </el-form-item>
      <FortuneSearchActions
        v-model:expanded="expanded"
        :loading="loading"
        :show-expand="canExpand"
        @search="onSearch()"
        @reset="resetForm()"
      />
    </el-form>
    <PureTableBar :title="tableTitle" :columns="columns" @refresh="onSearch">
      <template #buttons>
        <el-button
          v-if="canCurrentGroupActor"
          type="primary"
          :icon="useRenderIcon(AddFill)"
          @click="openFormDialog('add')"
        >
          新增物品
        </el-button>
      </template>
      <template v-slot="{ size, dynamicColumns }">
        <pure-table
          border
          align-whole="center"
          showOverflowTooltip
          table-layout="auto"
          :loading="loading"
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
          @page-size-change="handleSizeChange"
          @page-current-change="handleCurrentChange"
        >
          <template #operation="{ row }">
            <div class="op-btns">
              <el-button
                v-if="
                  canCurrentGroupActor && row.status === 1 && row.useByTimes
                "
                class="reset-margin"
                link
                type="success"
                :size="size"
                @click="handleIncrementUsageApi(row)"
              >
                +1
              </el-button>
              <el-button
                class="reset-margin"
                link
                type="success"
                :size="size"
                @click="openLinkedBills(row)"
              >
                {{
                  row.linkedBillCount && row.linkedBillCount > 0
                    ? `流水(${row.linkedBillCount})`
                    : "流水"
                }}
              </el-button>
              <el-button
                v-if="canCurrentGroupActor"
                class="reset-margin"
                link
                type="primary"
                :size="size"
                @click="openFormDialog('modify', row)"
              >
                编辑
              </el-button>
              <el-popconfirm
                v-if="canCurrentGroupActor"
                :title="`确认删除【${row.goodsName}】这条数据？数据一旦删除，将不可恢复！`"
                @confirm="handleRemoveGoodsKeeperApi(row)"
              >
                <template #reference>
                  <el-button
                    class="reset-margin"
                    link
                    type="danger"
                    :size="size"
                  >
                    删除
                  </el-button>
                </template>
              </el-popconfirm>
            </div>
          </template>
        </pure-table>
      </template>
    </PureTableBar>
    <goods-keeper-form
      v-if="formVisible"
      v-model="formVisible"
      :type="opType"
      :row="opRow"
      :group-id="searchForm.groupId"
      :book-id="searchForm.bookId"
      @success="onSearch"
    />

    <el-dialog
      v-model="linkedBillsVisible"
      :title="
        linkedBillsKeeperName
          ? `关联流水 — ${linkedBillsKeeperName}`
          : '关联流水'
      "
      width="80%"
      top="5vh"
      destroy-on-close
      @close="closeLinkedBills"
    >
      <pure-table
        border
        align-whole="center"
        showOverflowTooltip
        table-layout="auto"
        :loading="linkedBillsLoading"
        adaptive
        :data="linkedBillsData"
        :columns="linkedBillsColumns"
        :pagination="linkedBillsPagination"
        :paginationSmall="false"
        :header-cell-style="{
          background: 'var(--el-table-row-hover-bg-color)',
          color: 'var(--el-text-color-primary)'
        }"
        @page-size-change="handleLinkedBillsSizeChange"
        @page-current-change="handleLinkedBillsCurrentChange"
      />
      <template #footer>
        <el-button @click="closeLinkedBills">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useResponsiveForm } from "@/views/fortune/hooks/useResponsiveForm";
import FortuneSearchActions from "@/views/fortune/components/FortuneSearchActions.vue";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import AddFill from "@iconify-icons/ri/add-circle-line";
import PureTable from "@pureadmin/table";
import { PureTableBar } from "@/components/RePureTableBar";
import { useHook } from "@/views/fortune/goods-keeper/utils/hook";
import GoodsKeeperForm from "@/views/fortune/goods-keeper/goods-keeper-form.vue";
import { watch } from "vue";
import { getEnableBookList } from "@/api/fortune/book";
import { message } from "@/utils/message";

/** 组件name最好和菜单表中的router_name一致 */
defineOptions({
  name: "FortuneGoodsKeeper"
});

const {
  loading,
  groupOptions,
  bookOptions,
  columns,
  dataList,
  canCurrentGroupActor,
  pagination,
  searchForm,
  formVisible,
  opRow,
  opType,
  tableTitle,
  onSearch,
  openFormDialog,
  resetForm,
  handleCurrentChange,
  handleSizeChange,
  handleIncrementUsageApi,
  handleRemoveGoodsKeeperApi,
  linkedBillsVisible,
  linkedBillsLoading,
  linkedBillsData,
  linkedBillsKeeperName,
  linkedBillsPagination,
  linkedBillsColumns,
  openLinkedBills,
  closeLinkedBills,
  handleLinkedBillsSizeChange,
  handleLinkedBillsCurrentChange
} = useHook();
const { expanded, canExpand, isVisible } = useResponsiveForm(3);

watch(
  () => searchForm.groupId,
  async newGroupId => {
    if (!newGroupId) return;
    const bookRes = await getEnableBookList(newGroupId);
    bookOptions.value = bookRes.data ?? [];
    if (bookOptions.value.length === 0) {
      searchForm.bookId = undefined;
      message("请先启用或创建账本");
      return;
    }
    const defaultBookId = groupOptions.value?.find(
      group => group.groupId === newGroupId
    )?.defaultBookId;
    searchForm.bookId = bookOptions.value.some(b => b.bookId === defaultBookId)
      ? defaultBookId
      : bookOptions.value[0]?.bookId;
  }
);
watch(
  () => searchForm.bookId,
  async () => {
    await onSearch();
  }
);
</script>

<style scoped>
.op-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  justify-content: center;
}
</style>
