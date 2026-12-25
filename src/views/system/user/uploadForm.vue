<script setup lang="ts">
import { reactive, ref } from "vue";
import type { UploadRequestOptions } from "element-plus";
import { http } from "@/utils/http";
import { message } from "@/utils/message";

const emit = defineEmits<{
  success: [];
}>();

const props = defineProps<{
  onClose?: () => void;
}>();

/** 用户导入参数 */
const upload = reactive({
  loading: false
});

/** 下载模板操作（后端 CustomExcelUtil.getWriter(true) 输出标准 OOXML .xlsx 格式） */
function downloadTemplate() {
  http.download(
    "/system/users/excelTemplate",
    `user_template_${new Date().getTime()}.xlsx`
  );
}

/**
 * 统一走 PureHttp 上传请求，确保后端 HTTP 200 下的 ResponseDTO 业务错误码（如空文件、字段超长、重复账号）
 * 被拦截器准确识别并提示，避免原生 el-upload :action 误报“导入成功”或在失败时永久卡死 loading。
 */
async function handleUploadRequest(options: UploadRequestOptions) {
  const formData = new FormData();
  formData.append("file", options.file);
  upload.loading = true;
  try {
    await http.request<ResponseData<void>>("post", "/system/users/excel", {
      data: formData,
      headers: {
        "Content-Type": "multipart/form-data"
      }
    });
    formRef.value?.clearFiles();
    message("导入成功", { type: "success" });
    emit("success");
    props.onClose?.();
  } finally {
    upload.loading = false;
  }
}

const formRef = ref();

function getFormRef() {
  return formRef.value;
}

defineExpose({ getFormRef });
</script>

<template>
  <el-upload
    ref="formRef"
    :limit="1"
    accept=".xlsx,.xls"
    action="#"
    :http-request="handleUploadRequest"
    :disabled="upload.loading"
    :auto-upload="false"
    drag
  >
    <el-icon class="el-icon--upload"><upload-filled /></el-icon>
    <div class="el-upload__text">将文件拖到此处，或<em>点击上传</em></div>
    <template #tip>
      <div class="el-upload__tip text-center">
        <span>仅允许导入xls、xlsx格式文件。</span>
        <el-link
          type="primary"
          :underline="false"
          style="font-size: 12px; vertical-align: baseline"
          @click="downloadTemplate"
          >下载模板</el-link
        >
      </div>
    </template>
  </el-upload>
</template>
