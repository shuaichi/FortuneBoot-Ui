<template>
  <v-dialog
    v-model="visible"
    show-full-screen
    :fixed-body-height="false"
    :title="type === 'add' ? '新增账本' : '修改账本'"
    :loading="loading"
    @confirm="handleConfirm"
    @cancel="visible = false"
    @opened="handleOpened"
  >
    <el-form ref="formRef" :model="formData" label-width="120px" :rules="rules">
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="bookName" label="账本名称">
            <el-input
              v-model="formData.bookName"
              placeholder="请输入账本名称"
            />
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item prop="groupId" label="所属分组">
            <el-select
              v-model="formData.groupId"
              placeholder="请选择分组"
              style="width: 100%"
              :disabled="type === 'edit'"
            >
              <el-option
                v-for="item in groupOptions"
                :key="item.groupId"
                :label="item.groupName"
                :value="item.groupId"
              />
            </el-select>
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="defaultCurrency" label="默认币种">
            <el-select
              v-model="formData.defaultCurrency"
              placeholder="请选择币种"
              style="width: 100%"
              filterable
            >
              <el-option
                v-for="item in currencyOptions"
                :key="item.value"
                :label="item.label"
                :value="item.label"
              />
            </el-select>
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item
            v-if="props.type === 'add'"
            prop="bookTemplate"
            label="账本模板"
          >
            <el-select
              v-model="formData.bookTemplate"
              placeholder="请选择账本模板"
              style="width: 100%"
              filterable
              clearable
            >
              <el-option
                v-for="item in bookTemplateOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="sort" label="排序">
            <el-input-number
              v-model="formData.sort"
              :min="1"
              :max="999"
              controls-position="right"
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
        <!-- 对齐后端 FortuneBookModel.loadModifyCommand：PUT /fortune/book/base/modify 不处理 enable，编辑态启停统一走列表标签 PATCH 接口 -->
        <re-col v-if="props.type === 'add'" :value="12" :xs="24" :sm="24">
          <el-form-item label="启用状态">
            <el-switch
              v-model="formData.enable"
              inline-prompt
              :active-value="true"
              :inactive-value="false"
              active-text="启用"
              inactive-text="停用"
              :style="switchStyle"
            />
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="defaultExpenseAccountId" label="默认支出账户">
            <el-select
              v-model="formData.defaultExpenseAccountId"
              placeholder="请选择账户"
              style="width: 100%"
            >
              <el-option
                v-for="item in canExpenseOptions"
                :key="item.accountId"
                :label="item.accountName"
                :value="item.accountId"
              >
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="getAccountIcon(item)"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ item.accountName }}</span>
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item prop="defaultIncomeAccountId" label="默认收入账户">
            <el-select
              v-model="formData.defaultIncomeAccountId"
              placeholder="请选择账户"
              style="width: 100%"
            >
              <el-option
                v-for="item in canIncomeOptions"
                :key="item.accountId"
                :label="item.accountName"
                :value="item.accountId"
              >
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="getAccountIcon(item)"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ item.accountName }}</span>
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="defaultTransferOutAccountId" label="默认转出账户">
            <el-select
              v-model="formData.defaultTransferOutAccountId"
              placeholder="请选择账户"
              style="width: 100%"
            >
              <el-option
                v-for="item in canTransferOutOption"
                :key="item.accountId"
                :label="item.accountName"
                :value="item.accountId"
              >
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="getAccountIcon(item)"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ item.accountName }}</span>
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item prop="defaultTransferInAccountId" label="默认转入账户">
            <el-select
              v-model="formData.defaultTransferInAccountId"
              placeholder="请选择账户"
              style="width: 100%"
            >
              <el-option
                v-for="item in canTransferInOption"
                :key="item.accountId"
                :label="item.accountName"
                :value="item.accountId"
              >
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="getAccountIcon(item)"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ item.accountName }}</span>
                </span>
              </el-option>
            </el-select>
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col :value="24">
          <el-form-item prop="remark" label="备注">
            <el-input
              v-model="formData.remark"
              type="textarea"
              :rows="4"
              placeholder="请输入备注"
            />
          </el-form-item>
        </re-col>
      </el-row>
    </el-form>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { FormRules } from "element-plus";
import VDialog from "@/components/VDialog/VDialog.vue";
import { IconifyIconOnline } from "@/components/ReIcon";
import { getAccountIcon } from "@/utils/accountIcon";
import ReCol from "@/components/ReCol";
import {
  addBookApi,
  modifyBookApi,
  AddBookCommand,
  ModifyBookCommand,
  BookVo
} from "@/api/fortune/book";
import {
  getBookTemplate,
  getBookTemplateRemarkById,
  getCurrencyTemplate,
  GroupVo
} from "@/api/fortune/group";
import { getEnableGroupList } from "@/api/fortune/group";
import { usePublicHooks } from "@/views/system/hooks";
import { getEnableAccountList } from "@/api/fortune/account";
import { message } from "@/utils/message";

const props = defineProps<{
  type: "add" | "edit";
  modelValue: boolean;
  row?: BookVo;
}>();
const { switchStyle } = usePublicHooks();
const emits = defineEmits(["update:modelValue", "success"]);

const visible = computed({
  get: () => props.modelValue,
  set: v => emits("update:modelValue", v)
});

const loading = ref(false);
const formRef = ref();
const currencyOptions = ref([]);
const groupOptions = ref<Array<GroupVo>>();
const canExpenseOptions = ref([]);
const canIncomeOptions = ref([]);
const canTransferOutOption = ref([]);
const canTransferInOption = ref([]);
const bookTemplateOptions = ref([]);

const formData = reactive<AddBookCommand | ModifyBookCommand>({
  bookId: null,
  bookName: "",
  groupId: null,
  defaultCurrency: "CNY",
  defaultExpenseAccountId: null,
  defaultIncomeAccountId: null,
  defaultTransferOutAccountId: null,
  defaultTransferInAccountId: null,
  sort: null,
  remark: "",
  enable: true,
  bookTemplate: null
});

const rules: FormRules = {
  bookName: [{ required: true, message: "账本名称不能为空" }],
  groupId: [{ required: true, message: "所属分组不能为空" }],
  defaultCurrency: [{ required: true, message: "默认币种不能为空" }]
};

onMounted(async () => {
  const [currencyRes, groupRes, bookTemplateRes] = await Promise.all([
    getCurrencyTemplate(),
    getEnableGroupList(),
    getBookTemplate()
  ]);
  currencyOptions.value = currencyRes.data;
  groupOptions.value = groupRes.data;
  bookTemplateOptions.value = bookTemplateRes.data;
});
watch(
  () => formData.groupId,
  async () => {
    if (!formData.groupId) return;
    const enableAccountRes = await getEnableAccountList(formData.groupId);
    canExpenseOptions.value = enableAccountRes.data.filter(
      item => item.canExpense
    );
    canIncomeOptions.value = enableAccountRes.data.filter(
      item => item.canIncome
    );
    canTransferOutOption.value = enableAccountRes.data.filter(
      item => item.canTransferOut
    );
    canTransferInOption.value = enableAccountRes.data.filter(
      item => item.canTransferIn
    );
  }
);

watch(
  () => formData.bookTemplate,
  async () => {
    if (!formData.bookTemplate) return;
    const templateRemark = await getBookTemplateRemarkById(
      formData.bookTemplate
    );
    formData.remark = templateRemark.data;
  }
);

function handleOpened() {
  if (props.row) {
    Object.assign(formData, props.row);
  } else {
    formRef.value?.resetFields();
  }
}

async function handleConfirm() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  try {
    loading.value = true;
    if (props.type === "add") {
      await addBookApi(formData);
    } else {
      await modifyBookApi(formData);
    }
    message("操作成功", { type: "success" });
    visible.value = false;
    emits("success");
  } catch (e: unknown) {
    if (e instanceof Error) {
      message(e.message || "操作失败", { type: "error" });
    }
  } finally {
    loading.value = false;
  }
}
</script>
