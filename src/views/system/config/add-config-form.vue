<template>
  <el-dialog
    v-model="visible"
    title="新增参数"
    width="600px"
    @close="resetForm"
  >
    <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
      <el-form-item label="参数类型" prop="type">
        <el-select
          v-model="form.type"
          placeholder="请选择"
          class="!w-full"
          @change="onTypeChange"
        >
          <el-option label="内置参数" value="builtin" />
          <el-option label="自定义参数" value="custom" />
        </el-select>
      </el-form-item>

      <el-form-item label="参数名称" prop="configName">
        <component
          :is="form.type === 'builtin' ? 'el-select' : 'el-input'"
          v-model="form.configName"
          class="!w-full"
          placeholder="请输入/选择"
        >
          <template v-if="form.type === 'builtin'">
            <el-option
              v-for="item in descriptionOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </template>
        </component>
      </el-form-item>

      <el-form-item label="参数键名" prop="configKey">
        <component
          :is="form.type === 'builtin' ? 'el-select' : 'el-input'"
          v-model="form.configKey"
          class="!w-full"
          placeholder="请输入/选择"
          :disabled="form.type === 'builtin'"
        >
          <template v-if="form.type === 'builtin'">
            <el-option
              v-for="item in valueOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </template>
        </component>
      </el-form-item>

      <el-form-item label="参数值" prop="configValue">
        <el-input v-model="form.configValue" placeholder="请输入参数值" />
      </el-form-item>

      <el-form-item label="参数选项" prop="configOptions">
        <component
          :is="form.type === 'builtin' ? 'el-select' : 'el-input'"
          v-model="form.configOptions"
          class="!w-full"
          placeholder="请输入/选择,如果多个值以逗号间隔"
          :disabled="form.type === 'builtin'"
        >
          <template v-if="form.type === 'builtin'">
            <el-option
              v-for="item in optionOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </template>
        </component>
      </el-form-item>

      <el-form-item label="允许修改" prop="isAllowChange">
        <el-select
          v-model="form.isAllowChange"
          placeholder="请选择"
          class="!w-full"
          :disabled="form.type === 'builtin'"
        >
          <el-option label="是" value="true" />
          <el-option label="否" value="false" />
        </el-select>
      </el-form-item>

      <el-form-item label="备注" prop="remark">
        <el-input
          v-model="form.remark"
          type="textarea"
          placeholder="请输入备注"
          :disabled="form.type === 'builtin'"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" @click="handleSubmit">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from "vue";
import { getParamEnums, saveSystemConfig } from "@/api/system/config";
import { message } from "@/utils/message";

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", val: boolean): void;
  (e: "success"): void;
}>();

const visible = ref(props.modelValue);
const formRef = ref();
const form = reactive<{
  type: string;
  configName: string;
  configKey: string;
  configValue: string;
  configOptions: string;
  isAllowChange: string | boolean;
  remark: string;
}>({
  type: "custom",
  configName: "",
  configKey: "",
  configValue: "",
  configOptions: "",
  isAllowChange: "",
  remark: ""
});

watch(
  () => props.modelValue,
  val => (visible.value = val)
);
watch(visible, val => emit("update:modelValue", val));

watch(
  () => form.configName,
  async () => {
    if (form.type !== "builtin" || !form.configName) {
      return;
    }
    const configKey = configKeyDTOList.value.find(
      (item: any) => item.description === form.configName
    );
    if (!configKey) {
      return;
    }
    form.configKey = configKey.value ?? "";
    form.configValue = configKey.defaultValue ?? "";
    form.configOptions = configKey.option ?? "";
    // 后端 configKeyDTO.isAllowChange 为 Boolean，统一归一化为下拉框绑定的 "true"/"false" 字符串
    form.isAllowChange = String(Boolean(configKey.isAllowChange));
    form.remark = configKey.remark ?? "";
  }
);

const rules = {
  type: [{ required: true, message: "请选择参数类型", trigger: "change" }],
  configName: [
    { required: true, message: "请输入/选择参数名称", trigger: "blur" }
  ],
  configKey: [
    { required: true, message: "请输入/选择参数键名", trigger: "blur" }
  ],
  configValue: [{ required: true, message: "请输入参数值", trigger: "blur" }],
  isAllowChange: [
    { required: true, message: "请选择是否允许修改", trigger: "change" }
  ]
};

const descriptionOptions = ref([]);
const optionOptions = ref([]);
const valueOptions = ref([]);
const configKeyDTOList = ref([]);

const fetchEnumData = async () => {
  const res = await getParamEnums();
  const rows = res.data ?? [];
  configKeyDTOList.value = rows;
  descriptionOptions.value = rows.map(item => ({
    value: item.description,
    label: item.description
  }));
  optionOptions.value = rows
    .filter(item => item.option)
    .map(item => ({
      value: item.option,
      label: item.option
    }));
  valueOptions.value = rows.map(item => ({
    value: item.value,
    label: item.value
  }));
};

const onTypeChange = async () => {
  Object.assign(form, {
    configName: "",
    configKey: "",
    configValue: "",
    configOptions: "",
    isAllowChange: "",
    remark: ""
  });
  if (form.type === "builtin") await fetchEnumData();
};

const resetForm = () => {
  Object.assign(form, {
    type: "custom",
    configName: "",
    configKey: "",
    configValue: "",
    configOptions: "",
    isAllowChange: "",
    remark: ""
  });
  formRef.value?.clearValidate?.();
};

const handleSubmit = () => {
  formRef.value?.validate(async (valid: boolean) => {
    if (!valid) return;
    try {
      const payload = {
        configName: form.configName,
        configKey: form.configKey,
        configValue: form.configValue,
        isAllowChange:
          form.isAllowChange === true || form.isAllowChange === "true",
        configOptions: formatConfigOptions(form.configOptions),
        remark: form.remark
      };
      await saveSystemConfig(payload);
      message("操作成功", { type: "success" });
      visible.value = false;
      emit("success");
    } catch (err: any) {
      if (err instanceof Error) {
        message(err.message || "操作失败", { type: "error" });
      }
    }
  });
};

/**
 * 规范化 configOptions 为后端 ConfigModel.validateConfigOptionsOnWrite 要求的合法 JSON 字符串数组。
 * 注意：内置参数枚举（ConfigKeyEnum.option）本身已是形如 '["true","false"]' 的 JSON 字符串数组，
 * 严禁再次按逗号拆分双重序列化，否则会触发后端 CONFIG_VALUE_IS_NOT_IN_OPTIONS 校验失败。
 */
const formatConfigOptions = (options: unknown): string => {
  if (!options) return "[]";
  if (Array.isArray(options)) return JSON.stringify(options.map(String));
  if (typeof options === "string") {
    const trimmed = options.trim();
    if (!trimmed) return "[]";
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return JSON.stringify(parsed.map(String));
        }
      } catch {
        // 非合法 JSON 数组时回退至逗号切分逻辑
      }
    }
    return JSON.stringify(
      trimmed
        .split(/[,，]/)
        .map(v => v.trim())
        .filter(v => !!v)
    );
  }
  return JSON.stringify([String(options)]);
};
</script>
