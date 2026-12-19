<template>
  <v-dialog v-model="visible" title="新建存单" width="620">
    <el-form
      ref="formRef"
      v-loading="loading"
      :model="form"
      :rules="rules"
      label-width="100px"
    >
      <el-form-item label="存单名称" prop="depositName">
        <el-input
          v-model="form.depositName"
          placeholder="可留空，默认 存单-{起存日}"
        />
      </el-form-item>
      <el-form-item label="银行卡" prop="bankAccountId">
        <el-select
          v-model="form.bankAccountId"
          placeholder="请选择银行卡"
          style="width: 100%"
        >
          <el-option
            v-for="a in bankOptions"
            :key="a.accountId"
            :label="`${a.accountName}（¥${formatMoney(a.balance)}）`"
            :value="a.accountId"
          />
        </el-select>
      </el-form-item>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="本金" prop="principal">
            <el-input-number
              v-model="form.principal"
              :min="0.01"
              :precision="2"
              :step="1000"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="年利率(%)" prop="annualRate">
            <el-input-number
              v-model="form.annualRate"
              :min="0.0001"
              :max="100"
              :precision="4"
              :step="0.5"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="起存日" prop="startDate">
            <el-date-picker
              v-model="form.startDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="可补录过去日期"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="期限(月)" prop="termMonths">
            <el-input-number
              v-model="form.termMonths"
              :min="1"
              :max="360"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="付息方式" prop="interestType">
        <el-radio-group v-model="form.interestType">
          <el-radio :value="INTEREST_TYPE.PERIODIC">定期付息</el-radio>
          <el-radio :value="INTEREST_TYPE.MATURITY">到期一次还本付息</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-row v-if="form.interestType === INTEREST_TYPE.PERIODIC" :gutter="16">
        <el-col :span="12">
          <el-form-item label="付息频率" prop="payFrequency">
            <el-select v-model="form.payFrequency" style="width: 100%">
              <el-option
                v-for="o in payFrequencyOptions"
                :key="o.value"
                :label="o.label"
                :value="o.value"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="付息日" prop="payDay">
            <el-input-number
              v-model="form.payDay"
              :min="1"
              :max="31"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="备注" prop="remark">
        <el-input
          v-model="form.remark"
          type="textarea"
          :rows="2"
          maxlength="200"
        />
      </el-form-item>
    </el-form>

    <!-- 派息计划预览：数字一律来自后端 previewSchedule，与保存后详情逐字段一致 -->
    <div v-if="schedulePreview" class="schedule-preview">
      <div class="preview-title">
        派息计划预览：共 {{ schedulePreview.installmentCount }} 期，合计利息 ¥{{
          formatMoney(schedulePreview.totalInterest)
        }}，到期日
        {{ schedulePreview.maturityDate }}
      </div>
      <el-table
        :data="schedulePreview.installments"
        border
        size="small"
        max-height="220"
      >
        <el-table-column prop="seq" label="期次" width="60" />
        <el-table-column label="计息区间" min-width="170">
          <template #default="{ row }"
            >{{ row.periodStart }} ~ {{ row.dueDate }}</template
          >
        </el-table-column>
        <el-table-column prop="days" label="天数" width="65" />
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
      </el-table>
    </div>
    <div v-else class="preview-hint">填完必填项后显示派息计划</div>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="loading" @click="submit"
        >确定</el-button
      >
    </template>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import dayjs from "dayjs";
import VDialog from "@/components/VDialog/VDialog.vue";
import { message } from "@/utils/message";
import { getDefaultGroupId } from "@/api/fortune/group";
import { getEnableAccountList } from "@/api/fortune/account";
import {
  addDeposit,
  INTEREST_TYPE,
  PAY_FREQUENCY_LABELS,
  type DepositDetailVo
} from "@/api/fortune/deposit";
import { ACCOUNT_TYPE } from "@/utils/accountTypes";
import { formatMoney } from "@/views/fortune/deposit/utils/hook";
import { validateAddForm } from "@/views/fortune/deposit/utils/form";
import { useSchedulePreview } from "@/views/fortune/deposit/utils/schedule-preview";

defineOptions({ name: "DepositAdd" });

const props = defineProps<{ bookId: number }>();
const emit = defineEmits<{ success: [detail: DepositDetailVo] }>();

const visible = defineModel<boolean>({ default: false });
const formRef = ref();
const loading = ref(false);
const bankOptions = ref<Array<any>>([]);
let requestId = "";

const form = reactive({
  depositName: "",
  bankAccountId: undefined as number | undefined,
  principal: undefined as number | undefined,
  annualRate: undefined as number | undefined,
  startDate: dayjs().format("YYYY-MM-DD"),
  termMonths: 12 as number | undefined,
  interestType: INTEREST_TYPE.PERIODIC as number,
  payFrequency: 1 as number | undefined,
  payDay: 10 as number | undefined,
  remark: ""
});

const schedule = useSchedulePreview();
// P1-1：composable 返回普通对象，schedule.preview 是嵌套 Ref，模板不会自动解包 → 数字全空。
// 顶层 ref 由模板自动解包，模板统一读 schedulePreview。
const schedulePreview = schedule.preview;

/** 表单变化时按后端口径触发派息预览（校验通过才请求，前端零公式） */
watch(
  () => [
    form.bankAccountId,
    form.principal,
    form.annualRate,
    form.startDate,
    form.termMonths,
    form.interestType,
    form.payFrequency,
    form.payDay
  ],
  () => {
    const valid = validateAddForm(form) === null && !!form.bankAccountId;
    schedule.update(
      {
        bookId: props.bookId,
        principal: form.principal ?? 0,
        annualRate: form.annualRate ?? 0,
        startDate: form.startDate,
        termMonths: form.termMonths ?? 0,
        interestType: form.interestType,
        payFrequency:
          form.interestType === INTEREST_TYPE.PERIODIC
            ? form.payFrequency
            : undefined,
        payDay:
          form.interestType === INTEREST_TYPE.PERIODIC ? form.payDay : undefined
      },
      valid
    );
  }
);

const payFrequencyOptions = computed(() =>
  Object.entries(PAY_FREQUENCY_LABELS).map(([value, label]) => ({
    value: Number(value),
    label
  }))
);

const rules = {
  bankAccountId: [
    { required: true, message: "请选择银行卡", trigger: "change" }
  ],
  principal: [{ required: true, message: "请输入本金", trigger: "blur" }],
  annualRate: [{ required: true, message: "请输入年利率", trigger: "blur" }],
  startDate: [{ required: true, message: "请选择起存日", trigger: "change" }],
  termMonths: [{ required: true, message: "请输入期限", trigger: "blur" }]
};

function newRequestId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID)
    return crypto.randomUUID();
  return `deposit-${Date.now()}-${Math.random()}`;
}

watch(
  visible,
  async open => {
    if (!open) return;
    requestId = newRequestId();
    form.startDate = dayjs().format("YYYY-MM-DD");
    try {
      const groupRes = await getDefaultGroupId();
      const res = await getEnableAccountList(groupRes.data);
      // 可转出且非固定存款（存单账户不能作为本金来源）
      bankOptions.value = (res.data ?? []).filter(
        (a: any) => a.canTransferOut && a.accountType !== ACCOUNT_TYPE.DEPOSIT
      );
    } catch {
      message("加载银行卡失败", { type: "error" });
    }
    // v-if 挂载时 visible 可能已经是 true（点新建才渲染组件），watch 默认不回调首次值；
    // 必须 immediate 才能在「挂载即打开」路径加载银行卡。
  },
  { immediate: true }
);

async function submit() {
  const err = validateAddForm(form);
  if (err) {
    message(err, { type: "error" });
    return;
  }
  loading.value = true;
  try {
    const res = await addDeposit({
      bookId: props.bookId,
      requestId,
      depositName: form.depositName || undefined,
      bankAccountId: form.bankAccountId!,
      principal: form.principal!,
      annualRate: form.annualRate!,
      startDate: form.startDate,
      termMonths: form.termMonths!,
      interestType: form.interestType,
      payFrequency:
        form.interestType === INTEREST_TYPE.PERIODIC
          ? form.payFrequency
          : undefined,
      payDay:
        form.interestType === INTEREST_TYPE.PERIODIC ? form.payDay : undefined,
      remark: form.remark || undefined
    });
    requestId = newRequestId(); // 成功后重置，防止再次提交复用
    message("建单成功", { type: "success" });
    visible.value = false;
    emit("success", res.data as DepositDetailVo);
  } catch (error: any) {
    message(error?.msg ?? "建单失败", { type: "error" });
  } finally {
    loading.value = false;
  }
}

/** 暴露 form 供模板渲染级测试直接填必填项（不影响生产逻辑） */
defineExpose({ form });
</script>
