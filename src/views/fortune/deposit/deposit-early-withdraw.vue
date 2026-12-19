<template>
  <el-dialog v-model="visible" title="提前支取" width="520" destroy-on-close>
    <div v-loading="loading">
      <el-alert
        type="warning"
        :closable="false"
        show-icon
        title="提前支取按活期利率计息，未到期将损失大部分利息"
        class="mb-4"
      />
      <template v-if="preview">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="已持有"
            >{{ preview.heldDays }} 天</el-descriptions-item
          >
          <el-descriptions-item label="按活期应得"
            >¥{{ formatMoney(preview.demandInterest) }}</el-descriptions-item
          >
          <el-descriptions-item label="计划总利息"
            >¥{{
              formatMoney(preview.plannedTotalInterest)
            }}</el-descriptions-item
          >
          <el-descriptions-item label="已收利息"
            >¥{{ formatMoney(preview.paidInterest) }}</el-descriptions-item
          >
          <el-descriptions-item label="提前取会少拿">
            <span class="text-red-500 font-bold"
              >¥{{ formatMoney(preview.lossInterest) }}</span
            >
          </el-descriptions-item>
          <el-descriptions-item label="实到手">
            <span class="text-green-600 font-bold"
              >¥{{ formatMoney(preview.actualReceipt) }}</span
            >
          </el-descriptions-item>
        </el-descriptions>
        <div class="mt-4">
          <el-checkbox v-model="recoverLocal" @change="onRecoverChange"
            >银行扣回已发利息（扣回 ¥{{
              formatMoney(preview.recoverAmount)
            }}）</el-checkbox
          >
        </div>
      </template>
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="warning" :loading="loading" @click="onConfirm"
        >确认提前支取</el-button
      >
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import { ElMessageBox } from "element-plus";
import { formatMoney } from "@/views/fortune/deposit/utils/hook";
import { useEarlyWithdraw } from "@/views/fortune/deposit/utils/early-withdraw";

defineOptions({ name: "DepositEarlyWithdraw" });

const props = defineProps<{ bookId: number; depositId: number }>();
const emit = defineEmits<{ success: [] }>();

const visible = defineModel<boolean>({ default: false });
const { loading, recover, preview, loadPreview, setRecover, confirm } =
  useEarlyWithdraw(props.bookId, props.depositId);
const recoverLocal = ref(true);

watch(recover, v => (recoverLocal.value = v));

// v-if 挂载即打开时 el-dialog 不 emit open；用 visible 的 immediate watch 触发试算
watch(
  visible,
  open => {
    if (!open) return;
    recoverLocal.value = recover.value = true;
    void loadPreview();
  },
  { immediate: true }
);

function onRecoverChange(value: boolean) {
  void setRecover(value);
}

async function onConfirm() {
  try {
    await ElMessageBox.confirm(
      `确认提前支取？实到手 ¥${formatMoney(preview.value?.actualReceipt)}`,
      "危险操作",
      { type: "warning" }
    );
  } catch {
    return;
  }
  const ok = await confirm();
  if (ok) {
    visible.value = false;
    emit("success");
  }
}
</script>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}
</style>
