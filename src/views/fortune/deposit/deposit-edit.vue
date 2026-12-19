<template>
  <v-dialog v-model="visible" title="编辑存单" width="640">
    <el-alert
      v-if="!clean"
      type="warning"
      :closable="false"
      show-icon
      class="mb-3"
      title="这张存单已经产生利息流水，本金/利率/起存日/期限/银行卡不可改；要改请提前支取或作废重开"
    />
    <el-form :model="form" label-width="100px">
      <el-form-item label="存单名称">
        <el-input
          v-model="form.depositName"
          data-test="depositName"
          maxlength="50"
        />
      </el-form-item>
      <el-form-item label="银行卡">
        <el-select
          v-model="form.bankAccountId"
          data-test="bankAccountId"
          style="width: 100%"
          :disabled="!clean"
        >
          <el-option
            v-for="a in bankOptions"
            :key="a.accountId"
            :label="a.accountName"
            :value="a.accountId"
          />
        </el-select>
      </el-form-item>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="本金">
            <el-input-number
              v-model="form.principal"
              data-test="principal"
              :min="0.01"
              :precision="2"
              :disabled="!clean"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="年利率(%)">
            <el-input-number
              v-model="form.annualRate"
              data-test="annualRate"
              :min="0.0001"
              :max="100"
              :precision="4"
              :disabled="!clean"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="起存日">
            <el-date-picker
              v-model="form.startDate"
              data-test="startDate"
              type="date"
              value-format="YYYY-MM-DD"
              :disabled="!clean"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="期限(月)">
            <el-input-number
              v-model="form.termMonths"
              data-test="termMonths"
              :min="1"
              :max="360"
              :disabled="!clean"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="付息方式">
        <el-radio-group
          v-model="form.interestType"
          data-test="interestType"
          :disabled="!clean"
        >
          <el-radio :value="INTEREST_TYPE.PERIODIC">定期付息</el-radio>
          <el-radio :value="INTEREST_TYPE.MATURITY">到期一次还本付息</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-row v-if="form.interestType === INTEREST_TYPE.PERIODIC" :gutter="16">
        <el-col :span="12">
          <el-form-item label="付息频率">
            <el-select
              v-model="form.payFrequency"
              data-test="payFrequency"
              :disabled="!clean"
              style="width: 100%"
            >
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
          <el-form-item label="付息日">
            <el-input-number
              v-model="form.payDay"
              data-test="payDay"
              :min="1"
              :max="31"
              :disabled="!clean"
              style="width: 100%"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-form-item label="备注">
        <el-input
          v-model="form.remark"
          data-test="remark"
          type="textarea"
          :rows="2"
          maxlength="200"
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :loading="loading" @click="submit"
        >保存</el-button
      >
    </template>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import VDialog from "@/components/VDialog/VDialog.vue";
import { message } from "@/utils/message";
import { getEnableAccountList } from "@/api/fortune/account";
import { getDefaultGroupId } from "@/api/fortune/group";
import {
  DEPOSIT_STATUS,
  INSTALLMENT_STATUS,
  INTEREST_TYPE,
  PAY_FREQUENCY_LABELS,
  modifyDeposit,
  type DepositDetailVo
} from "@/api/fortune/deposit";
import { validateAddForm } from "@/views/fortune/deposit/utils/form";

defineOptions({ name: "DepositEdit" });

const props = defineProps<{ bookId: number; detail: DepositDetailVo }>();
const emit = defineEmits<{ success: [detail: DepositDetailVo] }>();
const visible = defineModel<boolean>({ default: false });
const loading = ref(false);
const bankOptions = ref<Array<any>>([]);

/** 干净单：存续中 + 无已确认期次 + 无额外利息 */
const clean = computed(() => {
  const d = props.detail;
  return (
    d.status === DEPOSIT_STATUS.ACTIVE &&
    !d.installments.some(i => i.status === INSTALLMENT_STATUS.CONFIRMED) &&
    (d.extras?.length ?? 0) === 0
  );
});

const form = reactive({
  depositName: "",
  bankAccountId: undefined as number | undefined,
  principal: undefined as number | undefined,
  annualRate: undefined as number | undefined,
  startDate: "",
  termMonths: undefined as number | undefined,
  interestType: INTEREST_TYPE.PERIODIC as number,
  payFrequency: undefined as number | undefined,
  payDay: undefined as number | undefined,
  remark: ""
});

const payFrequencyOptions = computed(() =>
  Object.entries(PAY_FREQUENCY_LABELS).map(([value, label]) => ({
    value: Number(value),
    label
  }))
);

/** 用 detail 回填表单（P1-1：挂载即开时也要填，不能等 visible 变化） */
function fill(d: DepositDetailVo) {
  form.depositName = d.depositName;
  form.bankAccountId = d.bankAccountId;
  form.principal = d.principal;
  form.annualRate = d.annualRate;
  form.startDate = d.startDate;
  form.termMonths = d.termMonths;
  form.interestType = d.interestType;
  form.payFrequency = d.payFrequency;
  form.payDay = d.payDay;
  form.remark = d.remark ?? "";
}

async function loadBankOptions() {
  try {
    const groupRes = await getDefaultGroupId();
    const res = await getEnableAccountList(groupRes.data);
    bankOptions.value = res.data ?? [];
  } catch {
    // 账户加载失败不影响只改名称/备注
  }
}

// v-if 挂载即打开时 visible 初值就是 true，必须 immediate 才触发回填
watch(
  visible,
  async open => {
    if (!open) return;
    fill(props.detail);
    void loadBankOptions();
  },
  { immediate: true }
);

// 保存成功后详情刷新（props.detail 变化），重填避免下次打开显示旧值
watch(
  () => props.detail,
  d => {
    if (visible.value && d) fill(d);
  }
);

async function submit() {
  loading.value = true;
  try {
    if (clean.value) {
      const err = validateAddForm(form);
      if (err) {
        message(err, { type: "error" });
        return;
      }
    }
    // 两档都提交全字段；档2后端按 QG-2 只允许名称/备注变化（其它字段前端已置灰，值保持原样）
    await modifyDeposit({
      bookId: props.bookId,
      depositId: props.detail.depositId,
      depositName: form.depositName,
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
      remark: form.remark
    });
    message("存单已更新", { type: "success" });
    visible.value = false;
    emit("success", props.detail);
  } catch (error: any) {
    message(error?.msg ?? "保存失败", { type: "error" });
  } finally {
    loading.value = false;
  }
}
</script>
