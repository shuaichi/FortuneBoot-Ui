<template>
  <el-dialog v-model="visible" title="确认到账" width="440" @open="resetDate">
    <div v-if="row" class="mb-4">
      第 {{ row.seq ?? row.installmentId }} 期：利息 ¥{{
        formatMoney(row.interestAmount)
      }}
      <span v-if="Number(row.principalAmount) > 0">
        + 本金 ¥{{ formatMoney(row.principalAmount) }}</span
      >
    </div>
    <el-form label-width="100px">
      <el-form-item label="确认时间">
        <el-date-picker
          v-model="confirmDate"
          type="datetime"
          placeholder="选择日期时间"
          value-format="YYYY-MM-DD HH:mm:ss"
          style="width: 100%"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="loading" @click="submit"
        >确认到账</el-button
      >
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from "vue";
import dayjs from "dayjs";
import { message } from "@/utils/message";
import { confirmInstallment } from "@/api/fortune/deposit";
import { formatMoney } from "@/views/fortune/deposit/utils/hook";

/** 确认到账公用弹窗：详情页与列表提醒条共用（P1-2），不新造样式。 */
const props = defineProps<{
  bookId: number;
  depositId: number;
  row: any | null;
}>();
const emit = defineEmits<{ confirmed: [] }>();

const visible = defineModel<boolean>({ default: false });
const loading = ref(false);
const confirmDate = ref(dayjs().format("YYYY-MM-DD HH:mm:ss"));

function resetDate() {
  confirmDate.value = dayjs().format("YYYY-MM-DD HH:mm:ss");
}

// v-if/el-dialog 挂载时 visible 已是 true 时也要重置（与 deposit-edit 同一个坑）
watch(
  visible,
  open => {
    if (open) resetDate();
  },
  { immediate: true }
);

async function submit() {
  if (!props.row) return;
  loading.value = true;
  try {
    await confirmInstallment({
      bookId: props.bookId,
      depositId: props.depositId,
      installmentId: props.row.installmentId,
      confirmDate: confirmDate.value
    });
    visible.value = false;
    message("确认到账成功", { type: "success" });
    emit("confirmed");
  } catch (error: any) {
    message(error?.msg ?? "确认失败", { type: "error" });
  } finally {
    loading.value = false;
  }
}
</script>
