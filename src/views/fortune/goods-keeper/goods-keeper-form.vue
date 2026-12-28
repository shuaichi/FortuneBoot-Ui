<template>
  <v-dialog
    v-model="visible"
    show-full-screen
    :fixed-body-height="false"
    :title="type === 'add' ? '新增物品' : '编辑物品'"
    :loading="loading"
    @confirm="handleConfirm"
    @cancel="visible = false"
    @opened="handleOpened"
  >
    <el-form ref="formRef" :model="formData" label-width="82px" :rules="rules">
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="bookId" label="账本" required>
            <el-select
              v-model="formData.bookId"
              :disabled="props.type !== 'add'"
              filterable
              placeholder="请选择账本"
              style="width: 100%"
              @change="() => handleBookChange(true)"
            >
              <el-option
                v-for="item in bookOptions"
                :key="item.bookId"
                :label="item.bookName"
                :value="item.bookId"
              />
            </el-select>
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item
            prop="goodsName"
            label="物品名称"
            required
            inline-message
          >
            <el-input
              v-model="formData.goodsName"
              placeholder="请输入物品名称"
            />
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="price" label="购入原价" required>
            <el-input-number
              v-model="formData.price"
              :precision="2"
              :min="0"
              :controls="false"
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item prop="purchaseDate" label="购买日期" required>
            <el-date-picker
              v-model="formData.purchaseDate"
              type="date"
              placeholder="选择购买日期"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="categoryId" label="分类" required>
            <el-tree-select
              v-model="formData.categoryId"
              :data="categoryOptions"
              check-strictly
              filterable
              placeholder="请选择分类"
              style="width: 100%"
              :props="categoryTreeProps"
              clearable
            >
              <template #default="{ data }">
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="data.icon || 'ep:menu'"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ data.categoryName }}</span>
                </span>
              </template>
            </el-tree-select>
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item prop="tagId" label="标签">
            <el-tree-select
              v-model="formData.tagId"
              :data="tagOptions"
              placeholder="请选择标签"
              style="width: 100%"
              check-strictly
              filterable
              clearable
              :props="tagTreeProps"
            >
              <template #default="{ data }">
                <span class="flex items-center">
                  <IconifyIconOnline
                    :icon="data.icon || 'ep:collection-tag'"
                    class="mr-1 shrink-0"
                  />
                  <span>{{ data.tagName }}</span>
                </span>
              </template>
            </el-tree-select>
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="warrantyDate" label="保修日期">
            <el-date-picker
              v-model="formData.warrantyDate"
              type="date"
              placeholder="选择保修日期"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
        <re-col :value="4">
          <el-form-item prop="useByTimes" label="按次使用">
            <el-switch
              v-model="formData.useByTimes"
              class="ml-2"
              style="
                --el-switch-on-color: #13ce66;
                --el-switch-off-color: #ff4949;
              "
            />
          </el-form-item>
        </re-col>
        <re-col :value="8">
          <el-form-item prop="usageNum" label="使用次数">
            <el-input-number
              v-model="formData.usageNum"
              :disabled="!formData.useByTimes"
              :precision="0"
              :min="0"
              :controls="false"
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
      </el-row>
      <el-row :gutter="30">
        <re-col :value="12">
          <el-form-item prop="status" label="状态">
            <el-select
              v-model="formData.status"
              filterable
              placeholder="请选择状态"
              style="width: 100%"
              @change="handleStatusChange"
            >
              <el-option
                v-for="item in statusOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item prop="retiredDate" label="退役日期">
            <el-date-picker
              v-model="formData.retiredDate"
              :disabled="formData.status === 1"
              type="date"
              placeholder="选择退役日期"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
        <re-col :value="12">
          <el-form-item prop="soldPrice" label="出售价格">
            <el-input-number
              v-model="formData.soldPrice"
              placeholder="请输入二手出售价格"
              :disabled="formData.status !== 3"
              :precision="2"
              :min="0"
              :controls="false"
              style="width: 100%"
            />
          </el-form-item>
        </re-col>
      </el-row>
      <el-alert
        v-if="showSoldDoubleCountWarning"
        type="warning"
        show-icon
        :closable="false"
        class="mb-4 sold-double-count-alert"
        title="防双计提醒：该归物已关联收入类回血流水（已自动冲减「关联净投入」）。若二手售出回款已通过关联收入账单入账，此处「出售价格」建议填 0，避免在综合净成本中重复扣减。"
      />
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
      <el-form-item label="附件" style="margin-bottom: 0">
        <el-upload
          multiple
          :auto-upload="false"
          list-type="picture"
          :limit="MAX_FILES_PER_OWNER"
          :on-exceed="handleFileExceed"
          :on-change="handleFileChange"
          :on-remove="handleFileRemove"
          :file-list="fileListDisplay"
          :on-preview="handleFilePreview"
        >
          <el-icon>
            <plus-icon />
          </el-icon>
        </el-upload>
      </el-form-item>
    </el-form>
  </v-dialog>
</template>

<script setup lang="ts">
import VDialog from "@/components/VDialog/VDialog.vue";
import { computed, onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { FormRules } from "element-plus";
import { Plus as PlusIcon } from "@element-plus/icons-vue";
import ReCol from "@/components/ReCol";
import { BookVo, getEnableBookList } from "@/api/fortune/book";
import {
  addGoodsKeeperApi,
  getGoodsKeeperFilesApi,
  modifyGoodsKeeperApi,
  AddGoodsKeeperCommand,
  ModifyGoodsKeeperCommand,
  GoodsKeeperVo
} from "@/api/fortune/goods-keeper";
import type { FileVo } from "@/api/fortune/file";
import { CategoryVo, getEnableCategoryList } from "@/api/fortune/category";
import { getEnableTagList, TagVo } from "@/api/fortune/tag";
import dayjs from "dayjs";
import { IconifyIconOnline } from "@/components/ReIcon";
import { message } from "@/utils/message";

// 对齐后端 FortuneFileService 配额常量：单归物最多 10 个附件，单批总大小不超过 20MB
const MAX_FILES_PER_OWNER = 10;
const MAX_BATCH_TOTAL_BYTES = 20 * 1024 * 1024;

interface KeeperUploadItem {
  uid: string | number;
  name: string;
  size?: number;
  url?: string;
  raw?: File;
  status?: "ready" | "uploading" | "success" | "fail";
  type?: string;
  isObjectUrl?: boolean;
}

const props = defineProps<Props>();
const loading = ref(false);
const formRef = ref();
const categoryOptions = ref<Array<CategoryVo>>([]);
const statusOptions = ref([
  {
    label: "在役",
    value: 1
  },
  {
    label: "退役",
    value: 2
  },
  {
    label: "已出售",
    value: 3
  }
]);
const tagOptions = ref<Array<TagVo>>();

const bookOptions = ref<Array<BookVo>>();
const fileList = ref<KeeperUploadItem[]>([]);

function revokeCreatedObjectUrls(items: KeeperUploadItem[]) {
  items.forEach(item => {
    if (item.isObjectUrl && item.url) {
      URL.revokeObjectURL(item.url);
    }
  });
}

onBeforeUnmount(() => {
  revokeCreatedObjectUrls(fileList.value);
});

onMounted(async () => {
  formData.bookId = props.bookId;
  formData.status = 1;
  formData.purchaseDate = dayjs(new Date()).format("YYYY-MM-DD");
  const book = await getEnableBookList(props.groupId);
  bookOptions.value = book.data;
  if (formData.bookId) {
    await handleBookChange();
  }
});

interface Props {
  type: "add" | "modify";
  modelValue: boolean;
  row?: GoodsKeeperVo;
  groupId: number;
  bookId: number;
}

const emits = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "success"): void;
}>();

const visible = computed({
  get: () => props.modelValue,
  set(v) {
    emits("update:modelValue", v);
  }
});

const tagTreeProps = {
  label: "tagName",
  value: "tagId",
  children: "children"
};
const categoryTreeProps = {
  label: "categoryName",
  value: "categoryId",
  children: "children"
};

const formData = reactive<AddGoodsKeeperCommand | ModifyGoodsKeeperCommand>({
  useByTimes: false,
  status: 1
});

/**
 * 【防双计交互保护】当归物已关联收入类回血账单（hasLinkedIncome=true）且用户将状态置为「已出售(3)」并填写 >0 的出售价格时，
 * 提示用户避免二手回款同时在「关联净投入」和「出售价格」两侧被重复扣减。
 */
const showSoldDoubleCountWarning = computed(
  () =>
    formData.status === 3 &&
    Number(formData.soldPrice ?? 0) > 0 &&
    Boolean(props.row?.hasLinkedIncome)
);

function handleStatusChange(val: number) {
  if (val === 1) {
    formData.retiredDate = undefined;
    formData.soldPrice = undefined;
  } else if (val !== 3) {
    formData.soldPrice = undefined;
  }
}

async function handleBookChange(resetSelection = false) {
  if (!formData.bookId) return;
  if (resetSelection) {
    formData.categoryId = undefined;
    formData.tagId = undefined;
  }
  const [categoryRes, tagRes] = await Promise.all([
    getEnableCategoryList(formData.bookId, 1),
    getEnableTagList(formData.bookId, 1)
  ]);
  categoryOptions.value = categoryRes.data;
  tagOptions.value = tagRes.data;
}

function handleFile2Blob(file: FileVo): Blob {
  const byteCharacters = atob(file.fileData);
  const bytes = new Uint8Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    bytes[i] = byteCharacters.charCodeAt(i);
  }
  return new Blob([bytes.buffer], { type: file.contentType });
}

function isImageByFileName(fileName = ""): boolean {
  const imageExtensions = [
    ".jpg",
    ".jpeg",
    ".png",
    ".gif",
    ".bmp",
    ".webp",
    ".svg",
    ".tiff",
    ".ico",
    ".heif",
    ".heic"
  ];
  const lower = fileName.toLowerCase();
  return imageExtensions.some(ext => lower.endsWith(ext));
}

function getFileIcon(fileName = ""): string {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  const icons: Record<string, string> = {
    pdf: "/static/file-icons/pdf.png",
    doc: "/static/file-icons/word.png",
    docx: "/static/file-icons/word.png",
    xls: "/static/file-icons/excel.png",
    xlsx: "/static/file-icons/excel.png",
    txt: "/static/file-icons/txt.png",
    ppt: "/static/file-icons/ppt.png",
    pptx: "/static/file-icons/ppt.png"
  };
  return icons[ext] || "/static/file-icons/default.svg";
}

const fileListDisplay = computed(() =>
  fileList.value.map(file => ({
    uid: Number(file.uid) || Date.now(),
    name: file.name,
    url: isImageByFileName(file.name) ? file.url : getFileIcon(file.name),
    status: file.status || "success"
  }))
);

function handleFileExceed() {
  message(`单个归物最多上传 ${MAX_FILES_PER_OWNER} 个附件`, {
    type: "warning"
  });
}

function handleFileChange(uploadFile: any) {
  if (fileList.value.length >= MAX_FILES_PER_OWNER) {
    handleFileExceed();
    return;
  }
  const rawFile: File | undefined = uploadFile.raw;
  const currentBytes = fileList.value.reduce(
    (sum, item) => sum + (item.size ?? item.raw?.size ?? 0),
    0
  );
  const nextBytes = currentBytes + (rawFile?.size ?? uploadFile.size ?? 0);
  if (nextBytes > MAX_BATCH_TOTAL_BYTES) {
    message("附件总大小不能超过 20MB", { type: "warning" });
    return;
  }
  const previewUrl =
    uploadFile.url || (rawFile ? URL.createObjectURL(rawFile) : undefined);
  fileList.value.push({
    uid: uploadFile.uid,
    name: uploadFile.name,
    size: rawFile?.size ?? uploadFile.size,
    url: previewUrl,
    raw: rawFile,
    status: "success",
    type: rawFile?.type,
    isObjectUrl: !uploadFile.url && Boolean(rawFile)
  });
}

function handleFileRemove(file: any) {
  const index = fileList.value.findIndex(
    f => String(f.uid) === String(file.uid) || f.name === file.name
  );
  if (index !== -1) {
    const [removed] = fileList.value.splice(index, 1);
    revokeCreatedObjectUrls([removed]);
  }
}

function handleFilePreview(file: any) {
  const target = fileList.value.find(
    f => String(f.uid) === String(file.uid) || f.name === file.name
  );
  if (!target?.url) return;
  if (isImageByFileName(target.name)) {
    window.open(target.url, "_blank");
  } else {
    const a = document.createElement("a");
    a.href = target.url;
    a.download = target.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}

async function handleOpened() {
  revokeCreatedObjectUrls(fileList.value);
  fileList.value = [];
  if (props.row) {
    Object.assign(formData, props.row);
    if (formData.bookId) {
      await handleBookChange();
    }
    // 后端 FortuneGoodsKeeperService.modify 采用全量替换附件契约（phyRemoveByGoodsKeeperId + batchAddForGoodsKeeper），
    // 编辑打开时必须拉取并回填存量附件，否则未改动附件直接保存会清空移动端或历史已上传附件。
    if (props.row.bookId && props.row.goodsKeeperId) {
      try {
        const fileRes = await getGoodsKeeperFilesApi(
          props.row.bookId,
          props.row.goodsKeeperId
        );
        fileList.value = (fileRes.data ?? []).map(file => {
          const blob = handleFile2Blob(file);
          return {
            uid: file.fileId,
            name: file.originalName,
            size: file.size,
            url: URL.createObjectURL(blob),
            raw: new File([blob], file.originalName, {
              type: file.contentType
            }),
            status: "success",
            type: file.contentType,
            isObjectUrl: true
          };
        });
      } catch (e: any) {
        console.error(e);
        message(e?.message || "加载归物附件失败", { type: "warning" });
      }
    }
  } else {
    formRef.value?.resetFields();
    formData.bookId = props.bookId;
    formData.status = 1;
    formData.useByTimes = false;
    formData.usageNum = 0;
    formData.retiredDate = undefined;
    formData.soldPrice = undefined;
    formData.purchaseDate = dayjs(new Date()).format("YYYY-MM-DD");
  }
}

async function handleConfirm() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  try {
    const totalBytes = fileList.value.reduce(
      (sum, f) => sum + (f.size ?? f.raw?.size ?? 0),
      0
    );
    if (fileList.value.length > MAX_FILES_PER_OWNER) {
      handleFileExceed();
      return;
    }
    if (totalBytes > MAX_BATCH_TOTAL_BYTES) {
      message("附件总大小不能超过 20MB", { type: "warning" });
      return;
    }
    loading.value = true;
    const submitData: AddGoodsKeeperCommand | ModifyGoodsKeeperCommand = {
      ...formData,
      retiredDate: formData.status === 1 ? undefined : formData.retiredDate,
      soldPrice: formData.status === 3 ? formData.soldPrice : undefined,
      usageNum: formData.useByTimes ? formData.usageNum : undefined
    };
    const formDataObj = new FormData();
    formDataObj.append(
      "data",
      new Blob([JSON.stringify(submitData)], {
        type: "application/json"
      })
    );
    if (fileList.value.length !== 0) {
      fileList.value.forEach(file => {
        if (file.raw) {
          formDataObj.append("files", file.raw);
        }
      });
    }
    switch (props.type) {
      case "add":
        await addGoodsKeeperApi(formDataObj);
        break;
      case "modify":
        await modifyGoodsKeeperApi(formDataObj);
        break;
      default:
        break;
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

const rules: FormRules = {
  bookId: [
    {
      required: true,
      message: "请选择账本"
    }
  ],
  goodsName: [
    {
      required: true,
      message: "请输入物品名称"
    }
  ],
  price: [
    {
      required: true,
      message: "请输入价格"
    }
  ],
  categoryId: [
    {
      required: true,
      message: "请选择分类"
    }
  ],
  purchaseDate: [
    {
      required: true,
      message: "请选择购买日期"
    }
  ],
  retiredDate: [
    {
      validator: (rule, value, callback) => {
        if ((formData.status === 2 || formData.status === 3) && !value) {
          callback(new Error("请选择退役日期"));
        } else {
          callback();
        }
      }
    }
  ],
  usageNum: [
    {
      validator: (rule, value, callback) => {
        if (formData.useByTimes && (value === null || value === undefined)) {
          callback(new Error("请输入使用次数"));
        } else {
          callback();
        }
      }
    }
  ]
};

defineExpose({
  formData,
  showSoldDoubleCountWarning,
  handleStatusChange
});
</script>
