<template>
  <el-drawer
    v-model="visible"
    :title="detail?.depositName ?? '存单详情'"
    size="900px"
    direction="rtl"
    destroy-on-close
  >
    <div v-loading="loading">
      <template v-if="detail">
        <!-- 头部信息 -->
        <el-descriptions :column="3" border class="mb-4">
          <el-descriptions-item label="状态">
            <el-tag :type="statusTagType(detail.status)">{{
              detail.statusDesc
            }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="本金"
            >¥{{ formatMoney(detail.principal) }}</el-descriptions-item
          >
          <el-descriptions-item label="年利率"
            >{{ formatMoney(detail.annualRate) }}%</el-descriptions-item
          >
          <el-descriptions-item label="起存日">{{
            detail.startDate
          }}</el-descriptions-item>
          <el-descriptions-item label="到期日">{{
            detail.maturityDate
          }}</el-descriptions-item>
          <el-descriptions-item label="期限"
            >{{ detail.termMonths }} 个月</el-descriptions-item
          >
          <el-descriptions-item label="付息方式">{{
            interestDesc
          }}</el-descriptions-item>
          <el-descriptions-item label="银行卡">{{
            detail.bankAccountName
          }}</el-descriptions-item>
          <el-descriptions-item label="存单账户">{{
            accountName
          }}</el-descriptions-item>
        </el-descriptions>

        <!-- 三数一进度 -->
        <el-row :gutter="12" class="mb-4">
          <el-col :span="6">
            <el-card shadow="never">
              <div class="text-gray-500 text-sm">累计已收利息</div>
              <div class="text-xl">
                ¥{{ formatMoney(detail.receivedInterest) }}
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card shadow="never">
              <div class="text-gray-500 text-sm">剩余期数</div>
              <div class="text-xl">
                {{ detail.remainingInstallmentCount }} 期
              </div>
              <div v-if="detail.nextDueDate" class="text-xs text-gray-400">
                下次 {{ detail.nextDueDate }} / ¥{{
                  formatMoney(detail.nextInterestAmount)
                }}
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card shadow="never">
              <div class="text-gray-500 text-sm">到期可得本金</div>
              <div class="text-xl">
                ¥{{ formatMoney(detail.maturityPrincipal) }}
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card shadow="never">
              <div class="text-gray-500 text-sm">持有进度</div>
              <div class="text-sm">
                已持有 {{ detail.heldDays }} 天 / 还剩
                {{ detail.remainingDays }} 天
              </div>
              <el-progress
                :percentage="
                  progressPercent(detail.heldDays, detail.remainingDays)
                "
                :stroke-width="8"
              />
            </el-card>
          </el-col>
        </el-row>

        <!-- 付息计划表 -->
        <div class="section-title">
          付息计划（{{ detail.installments.length }} 期）
        </div>
        <el-table :data="detail.installments" border size="small" class="mb-4">
          <el-table-column prop="seq" label="期次" width="60" />
          <el-table-column label="计息区间" min-width="180">
            <template #default="{ row }"
              >{{ row.periodStart }} ~ {{ row.dueDate }}</template
            >
          </el-table-column>
          <el-table-column prop="days" label="天数" width="70" />
          <el-table-column label="利息" width="100">
            <template #default="{ row }"
              >¥{{ formatMoney(row.interestAmount) }}</template
            >
          </el-table-column>
          <el-table-column label="本金" width="110">
            <template #default="{ row }"
              >¥{{ formatMoney(row.principalAmount) }}</template
            >
          </el-table-column>
          <el-table-column prop="statusDesc" label="状态" width="90" />
          <el-table-column label="操作" width="100">
            <template #default="{ row }">
              <el-button
                v-if="canConfirmInstallment(row.status, row.dueDate, today)"
                link
                type="primary"
                @click="onConfirmInstallment(row)"
                >确认到账</el-button
              >
              <span v-else-if="row.confirmDate" class="text-xs text-gray-400">{{
                row.confirmDate
              }}</span>
            </template>
          </el-table-column>
        </el-table>

        <!-- 额外利息 -->
        <div class="section-title">
          额外利息
          <el-button link type="primary" @click="extraVisible = true"
            >记一笔额外利息</el-button
          >
        </div>
        <el-table :data="detail.extras" border size="small" class="mb-4">
          <el-table-column label="金额" width="120">
            <template #default="{ row }"
              >¥{{ formatMoney(row.amount) }}</template
            >
          </el-table-column>
          <el-table-column prop="receivedDate" label="到账日" width="120" />
          <el-table-column prop="remark" label="备注" />
        </el-table>

        <!-- 底部操作 -->
        <div class="flex gap-2">
          <el-button
            v-if="detail.status === DEPOSIT_STATUS.ACTIVE"
            type="warning"
            @click="withdrawVisible = true"
            >提前支取</el-button
          >
          <el-button v-if="canCancel" type="danger" plain @click="onCancel"
            >作废存单</el-button
          >
          <el-button @click="exportHuman">导出 Excel</el-button>
          <el-button @click="exportMachine">导出 JSON</el-button>
        </div>

        <!-- 额外利息弹窗 -->
        <el-dialog v-model="extraVisible" title="记一笔额外利息" width="420">
          <el-form :model="extraForm" label-width="80px">
            <el-form-item label="金额">
              <el-input-number
                v-model="extraForm.amount"
                :min="0.01"
                :precision="2"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="到账日">
              <el-date-picker
                v-model="extraForm.receivedDate"
                type="date"
                value-format="YYYY-MM-DD"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="备注">
              <el-input v-model="extraForm.remark" maxlength="200" />
            </el-form-item>
          </el-form>
          <template #footer>
            <el-button @click="extraVisible = false">取消</el-button>
            <el-button type="primary" @click="submitExtra">确定</el-button>
          </template>
        </el-dialog>

        <EarlyWithdraw
          v-if="withdrawVisible"
          v-model="withdrawVisible"
          :book-id="bookId"
          :deposit-id="depositId"
          @success="onWithdrawSuccess"
        />
      </template>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import dayjs from "dayjs";
import { ElMessageBox } from "element-plus";
import { message } from "@/utils/message";
import {
  addExtraInterest,
  confirmInstallment,
  DEPOSIT_STATUS,
  exportDepositHuman,
  exportDepositMachine,
  getDepositDetail,
  INTEREST_TYPE,
  PAY_FREQUENCY_LABELS,
  voidDeposit,
  type DepositDetailVo,
  type InstallmentVo
} from "@/api/fortune/deposit";
import { formatMoney, statusTagType } from "@/views/fortune/deposit/utils/hook";
import {
  canCancelDeposit,
  canConfirmInstallment,
  progressPercent
} from "@/views/fortune/deposit/utils/detail";
import EarlyWithdraw from "@/views/fortune/deposit/deposit-early-withdraw.vue";

defineOptions({ name: "DepositDetail" });

const props = defineProps<{
  bookId: number;
  depositId: number;
  initial?: DepositDetailVo | null;
}>();
const emit = defineEmits<{ confirmed: [] }>();

const visible = defineModel<boolean>({ default: false });
const loading = ref(false);
const detail = ref<DepositDetailVo | null>(null);
const extraVisible = ref(false);
const withdrawVisible = ref(false);
const extraForm = reactive({ amount: 0, receivedDate: "", remark: "" });
const today = dayjs().format("YYYY-MM-DD");

const interestDesc = computed(() => {
  const d = detail.value;
  if (!d) return "";
  if (d.interestType === INTEREST_TYPE.MATURITY) return "到期一次还本付息";
  const freq = PAY_FREQUENCY_LABELS[d.payFrequency ?? 0] ?? "";
  return `按期付息 · ${freq} · 每月 ${d.payDay} 号`;
});

const accountName = computed(() => detail.value?.depositName ?? "");

const canCancel = computed(() => {
  const d = detail.value;
  if (!d) return false;
  const confirmed = d.installments.filter(
    i => i.status === 2 /* CONFIRMED */
  ).length;
  return canCancelDeposit(d.status, confirmed, d.extras.length);
});

async function load() {
  loading.value = true;
  try {
    const res = await getDepositDetail(props.bookId, props.depositId);
    detail.value = res.data as DepositDetailVo;
  } catch (error: any) {
    message(error?.msg ?? "加载详情失败", { type: "error" });
  } finally {
    loading.value = false;
  }
}

watch(
  visible,
  open => {
    if (!open) return;
    if (props.initial && props.initial.depositId === props.depositId) {
      detail.value = props.initial;
    } else {
      void load();
    }
  },
  { immediate: true }
);

async function onConfirmInstallment(row: InstallmentVo) {
  try {
    await ElMessageBox.confirm(
      `确认第 ${row.seq} 期到账：利息 ¥${formatMoney(row.interestAmount)}` +
        (row.principalAmount > 0
          ? ` + 本金 ¥${formatMoney(row.principalAmount)}`
          : ""),
      "确认到账",
      { type: "warning" }
    );
  } catch {
    return;
  }
  try {
    await confirmInstallment({
      bookId: props.bookId,
      depositId: props.depositId,
      installmentId: row.installmentId
    });
    message("确认到账成功", { type: "success" });
    await load();
    emit("confirmed");
  } catch (error: any) {
    message(error?.msg ?? "确认失败", { type: "error" });
  }
}

async function submitExtra() {
  try {
    await addExtraInterest({
      bookId: props.bookId,
      depositId: props.depositId,
      amount: extraForm.amount,
      receivedDate: extraForm.receivedDate || today,
      remark: extraForm.remark || undefined
    });
    extraVisible.value = false;
    message("已记额外利息", { type: "success" });
    await load();
  } catch (error: any) {
    message(error?.msg ?? "记额外利息失败", { type: "error" });
  }
}

async function onCancel() {
  try {
    await ElMessageBox.confirm(
      `确认作废「${detail.value?.depositName}」？此操作将撤销建单流水并删除存单账户。`,
      "危险操作",
      { type: "error" }
    );
  } catch {
    return;
  }
  try {
    await voidDeposit({ bookId: props.bookId, depositId: props.depositId });
    message("已作废", { type: "success" });
    visible.value = false;
    emit("confirmed");
  } catch (error: any) {
    message(error?.msg ?? "作废失败", { type: "error" });
  }
}

function onWithdrawSuccess() {
  void load();
  emit("confirmed");
}

function exportHuman() {
  exportDepositHuman(props.bookId);
}
function exportMachine() {
  exportDepositMachine(props.bookId);
}
</script>

<style scoped>
.section-title {
  margin: 12px 0 8px;
  font-weight: 600;
}

.mb-4 {
  margin-bottom: 16px;
}
</style>
