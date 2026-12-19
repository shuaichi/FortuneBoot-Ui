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
        <el-table
          :data="detail.installments"
          border
          size="small"
          class="mb-4 cursor-pointer"
          @row-click="openBillEditor"
        >
          <el-table-column prop="seq" label="期次" width="60" />
          <el-table-column label="计息区间" min-width="180">
            <template #default="{ row }"
              >{{ row.periodStart }} ~ {{ row.dueDate }}</template
            >
          </el-table-column>
          <el-table-column prop="days" label="天数" width="70" />
          <el-table-column label="计划利息" width="100">
            <template #default="{ row }">
              <el-button
                v-if="row.bill"
                link
                type="primary"
                @click.stop="openBillEditor(row)"
                >¥{{ formatMoney(row.interestAmount) }}</el-button
              >
              <span v-else>¥{{ formatMoney(row.interestAmount) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="实际金额" width="100">
            <template #default="{ row }">
              <el-button
                v-if="row.actualAmount != null"
                link
                type="primary"
                @click.stop="openBillEditor(row)"
                >¥{{ formatMoney(row.actualAmount) }}</el-button
              >
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="本金" width="110">
            <template #default="{ row }"
              >¥{{ formatMoney(row.principalAmount) }}</template
            >
          </el-table-column>
          <el-table-column label="银行" width="110">
            <template #default="{ row }">{{ row.accountName || "-" }}</template>
          </el-table-column>
          <el-table-column label="时间" width="160">
            <template #default="{ row }">{{
              formatDateTime(row.tradeTime)
            }}</template>
          </el-table-column>
          <el-table-column label="备注" min-width="120">
            <template #default="{ row }">{{ row.remark || "-" }}</template>
          </el-table-column>
          <el-table-column label="附件" width="100">
            <template #default="{ row }">{{
              row.fileNames?.length ? row.fileNames.join("、") : "-"
            }}</template>
          </el-table-column>
          <el-table-column prop="statusDesc" label="状态" width="90" />
          <el-table-column label="操作" width="140">
            <template #default="{ row }">
              <el-button
                v-if="canConfirmInstallment(row.status, row.dueDate, today)"
                link
                type="primary"
                @click.stop="onConfirmInstallment(row)"
                >确认到账</el-button
              >
              <el-button
                v-if="canDeleteInstallment(row)"
                link
                type="danger"
                @click.stop="onRemoveInstallment(row)"
                >删除</el-button
              >
            </template>
          </el-table-column>
        </el-table>

        <!-- 额外利息 -->
        <div class="section-title">
          额外利息
          <el-button link type="primary" @click="openExtraDialog"
            >记一笔额外利息</el-button
          >
        </div>
        <el-table
          :data="detail.extras"
          border
          size="small"
          class="mb-4 cursor-pointer"
          @row-click="openBillEditor"
        >
          <el-table-column label="到账金额" width="120">
            <template #default="{ row }">
              <el-button link type="primary" @click.stop="openBillEditor(row)"
                >¥{{ formatMoney(row.amount) }}</el-button
              >
            </template>
          </el-table-column>
          <el-table-column label="到账时间" width="170">
            <template #default="{ row }">{{
              formatDateTime(row.receivedDate)
            }}</template>
          </el-table-column>
          <el-table-column label="银行" width="120">
            <template #default="{ row }">{{ row.accountName || "-" }}</template>
          </el-table-column>
          <el-table-column label="备注" min-width="120">
            <template #default="{ row }">{{ row.remark || "-" }}</template>
          </el-table-column>
          <el-table-column label="附件" width="120">
            <template #default="{ row }">{{
              row.fileNames?.length ? row.fileNames.join("、") : "-"
            }}</template>
          </el-table-column>
          <el-table-column label="操作" width="80">
            <template #default="{ row }">
              <el-button
                v-if="canDeleteExtra(row)"
                link
                type="danger"
                @click.stop="onRemoveExtra(row)"
                >删除</el-button
              >
            </template>
          </el-table-column>
        </el-table>

        <!-- 底部操作 -->
        <div class="flex gap-2">
          <el-button
            v-if="detail.status === DEPOSIT_STATUS.ACTIVE"
            type="primary"
            plain
            @click="openEditDeposit"
            >编辑存单</el-button
          >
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

        <!-- 确认到账弹窗：时间精确到秒，默认当前 -->
        <el-dialog v-model="confirmVisible" title="确认到账" width="440">
          <div v-if="confirmRow" class="mb-4">
            第 {{ confirmRow.seq }} 期：利息 ¥{{
              formatMoney(confirmRow.interestAmount)
            }}
            <span v-if="confirmRow.principalAmount > 0">
              + 本金 ¥{{ formatMoney(confirmRow.principalAmount) }}</span
            >
          </div>
          <el-form label-width="100px">
            <el-form-item label="确认时间">
              <el-date-picker
                v-model="confirmForm.confirmDate"
                type="datetime"
                placeholder="选择日期时间"
                value-format="YYYY-MM-DD HH:mm:ss"
                style="width: 100%"
              />
            </el-form-item>
          </el-form>
          <template #footer>
            <el-button @click="confirmVisible = false">取消</el-button>
            <el-button type="primary" @click="doConfirmInstallment"
              >确认到账</el-button
            >
          </template>
        </el-dialog>

        <!-- 额外利息弹窗：金额/到账时间/到款账户/备注/附件（沿用账单附件组件范式） -->
        <el-dialog v-model="extraVisible" title="记一笔额外利息" width="520">
          <el-form :model="extraForm" label-width="90px">
            <el-form-item label="金额">
              <el-input-number
                v-model="extraForm.amount"
                :min="0.01"
                :precision="2"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="到账时间">
              <el-date-picker
                v-model="extraForm.receivedDate"
                type="datetime"
                placeholder="选择日期时间"
                value-format="YYYY-MM-DD HH:mm:ss"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item label="到款账户">
              <el-select
                v-model="extraForm.accountId"
                placeholder="默认存单银行卡"
                style="width: 100%"
              >
                <el-option
                  v-for="a in extraAccountOptions"
                  :key="a.accountId"
                  :label="a.accountName"
                  :value="a.accountId"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="备注">
              <el-input v-model="extraForm.remark" maxlength="200" />
            </el-form-item>
            <el-form-item label="附件">
              <el-upload
                multiple
                :auto-upload="false"
                list-type="picture"
                :on-change="onExtraFileChange"
                :on-remove="onExtraFileRemove"
                :file-list="extraFileList"
              >
                <el-button type="primary" link>上传附件</el-button>
              </el-upload>
            </el-form-item>
          </el-form>
          <template #footer>
            <el-button @click="extraVisible = false">取消</el-button>
            <el-button type="primary" @click="submitExtra">确定</el-button>
          </template>
        </el-dialog>

        <!-- G-3 编辑存单弹窗 -->
        <DepositEdit
          v-if="editVisible && detail"
          v-model="editVisible"
          :book-id="bookId"
          :detail="detail"
          @success="onEditSuccess"
        />

        <!-- G-1/G-2 派生流水账单编辑弹窗（点金额/修改同一个入口） -->
        <BillForm
          v-if="billEditorVisible"
          v-model="billEditorVisible"
          :group-id="groupId"
          :book-id="bookId"
          type="edit"
          :row="billEditorRow"
          @success="onBillEditorSuccess"
        />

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
import { getEnableAccountList } from "@/api/fortune/account";
import { getDefaultGroupId } from "@/api/fortune/group";
import {
  addExtraInterest,
  confirmInstallment,
  DEPOSIT_STATUS,
  exportDepositHuman,
  exportDepositMachine,
  getDepositDetail,
  INSTALLMENT_STATUS,
  removeExtraInterest,
  removeInstallmentConfirm,
  voidDeposit,
  type DepositDetailVo,
  type InstallmentVo
} from "@/api/fortune/deposit";
import { formatMoney, statusTagType } from "@/views/fortune/deposit/utils/hook";
import {
  canCancelDeposit,
  canConfirmInstallment,
  canDeleteExtra,
  canDeleteInstallment,
  formatDateTime,
  interestDesc as buildInterestDesc,
  pickBillForEditor,
  progressPercent,
  removeExtraConfirmText,
  removeInstallmentConfirmText
} from "@/views/fortune/deposit/utils/detail";
import EarlyWithdraw from "@/views/fortune/deposit/deposit-early-withdraw.vue";
import DepositEdit from "@/views/fortune/deposit/deposit-edit.vue";
import BillForm from "@/views/fortune/bill/bill-form.vue";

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
// 确认到账弹窗（时间到秒）
const confirmVisible = ref(false);
const confirmRow = ref<InstallmentVo | null>(null);
const confirmForm = reactive({
  confirmDate: dayjs().format("YYYY-MM-DD HH:mm:ss")
});
// 额外利息弹窗
const extraForm = reactive({
  amount: 0,
  receivedDate: dayjs().format("YYYY-MM-DD HH:mm:ss"),
  accountId: undefined as number | undefined,
  remark: ""
});
const extraAccountOptions = ref<
  Array<{ accountId: number; accountName: string }>
>([]);
const extraFileList = ref<Array<any>>([]);
// G-3 编辑存单
const editVisible = ref(false);
// G-1/G-2 点金额/【修改】打开账单编辑弹窗
const billEditorVisible = ref(false);
const billEditorRow = ref<any>(null);
const groupId = ref<number>(0);
const today = dayjs().format("YYYY-MM-DD");

const interestDesc = computed(() => {
  const d = detail.value;
  if (!d) return "";
  return buildInterestDesc(d.interestType, d.payFrequency, d.payDay);
});

const accountName = computed(() => detail.value?.depositName ?? "");

const canCancel = computed(() => {
  const d = detail.value;
  if (!d) return false;
  const confirmed = d.installments.filter(
    i => i.status === INSTALLMENT_STATUS.CONFIRMED
  ).length;
  return canCancelDeposit(d.status, confirmed, d.extras.length);
});

async function load() {
  loading.value = true;
  try {
    const [res, groupRes] = await Promise.all([
      getDepositDetail(props.bookId, props.depositId),
      getDefaultGroupId()
    ]);
    detail.value = res.data as DepositDetailVo;
    groupId.value = groupRes.data;
  } catch (error: any) {
    message(error?.msg ?? "加载详情失败", { type: "error" });
  } finally {
    loading.value = false;
  }
}

/** G-3：打开编辑存单弹窗 */
function openEditDeposit() {
  editVisible.value = true;
}

/** G-1/G-2：点金额或【修改】→ 打开派生流水的账单编辑弹窗 */
/** P1-1：直接用后端返回的完整账单对象传给 BillForm，不再拼假账单（避免103/33011/标题被冲） */
function openBillEditor(row: any) {
  const bill = pickBillForEditor(row);
  if (!bill) {
    message("该期次还没有派生流水", { type: "warning" });
    return;
  }
  billEditorRow.value = bill;
  billEditorVisible.value = true;
}

function onBillEditorSuccess() {
  billEditorVisible.value = false;
  void load();
  emit("confirmed");
}

function onEditSuccess() {
  void load();
  emit("confirmed");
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

/** 打开确认弹窗（时间默认当前到秒，可改） */
function onConfirmInstallment(row: InstallmentVo) {
  confirmRow.value = row;
  confirmForm.confirmDate = dayjs().format("YYYY-MM-DD HH:mm:ss");
  confirmVisible.value = true;
}

async function doConfirmInstallment() {
  const row = confirmRow.value;
  if (!row) return;
  try {
    await confirmInstallment({
      bookId: props.bookId,
      depositId: props.depositId,
      installmentId: row.installmentId,
      confirmDate: confirmForm.confirmDate
    });
    confirmVisible.value = false;
    message("确认到账成功", { type: "success" });
    await load();
    emit("confirmed");
  } catch (error: any) {
    message(error?.msg ?? "确认失败", { type: "error" });
  }
}

/** 删除某期已确认的派生流水：二次确认 → 期次回待收、可重新确认 */
async function onRemoveInstallment(row: InstallmentVo) {
  const text = removeInstallmentConfirmText(row, formatMoney);
  try {
    await ElMessageBox.confirm(text, "删除到账流水", {
      type: "warning",
      confirmButtonText: "确定删除",
      cancelButtonText: "取消"
    });
  } catch {
    return;
  }
  try {
    await removeInstallmentConfirm({
      bookId: props.bookId,
      depositId: props.depositId,
      installmentId: row.installmentId
    });
    message("已删除，本期回到待收", { type: "success" });
    await load();
    emit("confirmed");
  } catch (error: any) {
    message(error?.msg ?? "删除失败", { type: "error" });
  }
}

/** 删除一笔额外利息：二次确认 → extra 行与派生流水一并删除 */
async function onRemoveExtra(row: any) {
  try {
    await ElMessageBox.confirm(
      removeExtraConfirmText(row, formatMoney),
      "删除额外利息",
      {
        type: "warning",
        confirmButtonText: "确定删除",
        cancelButtonText: "取消"
      }
    );
  } catch {
    return;
  }
  try {
    await removeExtraInterest({
      bookId: props.bookId,
      depositId: props.depositId,
      extraId: row.extraId
    });
    message("已删除额外利息", { type: "success" });
    await load();
    emit("confirmed");
  } catch (error: any) {
    message(error?.msg ?? "删除失败", { type: "error" });
  }
}

/** 打开额外利息弹窗时加载可收款账户（默认选中存单银行卡） */
async function openExtraDialog() {
  extraForm.receivedDate = dayjs().format("YYYY-MM-DD HH:mm:ss");
  extraForm.accountId = detail.value?.bankAccountId;
  extraFileList.value = [];
  try {
    const groupRes = await getDefaultGroupId();
    const res = await getEnableAccountList(groupRes.data);
    extraAccountOptions.value = (res.data ?? [])
      .filter((a: any) => a.canIncome && a.enable)
      .map((a: any) => ({
        accountId: a.accountId,
        accountName: a.accountName
      }));
  } catch {
    // 账户加载失败不影响手填（默认银行卡已在）
  }
  extraVisible.value = true;
}

function onExtraFileChange(uploadFile: any) {
  extraFileList.value.push(uploadFile);
}
function onExtraFileRemove(uploadFile: any) {
  const idx = extraFileList.value.findIndex(f => f.uid === uploadFile.uid);
  if (idx >= 0) extraFileList.value.splice(idx, 1);
}

async function submitExtra() {
  try {
    const fd = new FormData();
    fd.append(
      "data",
      JSON.stringify({
        bookId: props.bookId,
        depositId: props.depositId,
        amount: extraForm.amount,
        receivedDate: extraForm.receivedDate || undefined,
        accountId: extraForm.accountId,
        remark: extraForm.remark || undefined
      })
    );
    for (const f of extraFileList.value) {
      if (f.raw) fd.append("files", f.raw);
    }
    await addExtraInterest(fd);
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
