<script setup lang="ts">
import ReCropper from "@/components/ReCropper";
import { formatBytes } from "@pureadmin/utils";
import { computed, ref, watch } from "vue";
import { uploadUserAvatarApi, type UserDTO } from "@/api/system/user";
import { useUserStoreHook } from "@/store/modules/user";
import { resolveAvatarUrl } from "@/layout/hooks/useNav";
import { message } from "@/utils/message";

// 对齐后端 FileUploadUtils.MAX_AVATAR_FILE_SIZE = 2MB
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

const props = defineProps<{
  user?: UserDTO;
}>();

const userStore = useUserStoreHook();

const infos = ref();
const imgBlob = ref<Blob>();
const refCropper = ref();
const showPopover = ref(false);
const cropperImg = ref<string>("");
const previewImg = ref<string>("");
const uploading = ref(false);

const displayAvatar = computed(() =>
  resolveAvatarUrl(props.user?.avatar || userStore.currentUserInfo?.avatar)
);

watch(
  displayAvatar,
  val => {
    cropperImg.value = val;
  },
  { immediate: true }
);

function onCropper({ base64, blob, info }) {
  infos.value = info;
  imgBlob.value = blob;
  previewImg.value = base64;
}

const open = ref(false);
const visible = ref(false);

function handleOpenDialog() {
  cropperImg.value = displayAvatar.value;
  previewImg.value = displayAvatar.value;
  imgBlob.value = undefined;
  open.value = true;
}

/** 上传图片 */
async function uploadImg() {
  if (!imgBlob.value) {
    message("请先在裁剪区选择或调整头像图片", { type: "warning" });
    return;
  }
  if (imgBlob.value.size > MAX_AVATAR_BYTES) {
    message("头像图片大小不能超过 2MB", { type: "warning" });
    return;
  }
  const formData = new FormData();
  formData.append("avatarfile", imgBlob.value, "avatar.png");
  uploading.value = true;
  try {
    const res = await uploadUserAvatarApi(formData);
    const nextAvatar = (res as any)?.data?.imgUrl;
    if (nextAvatar) {
      userStore.SET_AVATAR(nextAvatar);
    } else {
      await userStore.ensureUserProfile(true);
    }
    open.value = false;
    visible.value = false;
    message("上传图片成功", { type: "success" });
  } finally {
    uploading.value = false;
  }
}
</script>
<template>
  <div class="user-info-head" @click="handleOpenDialog">
    <el-avatar :size="120" :src="displayAvatar" />
  </div>
  <el-dialog
    v-model="open"
    title="修改头像"
    width="900px"
    append-to-body
    @opened="visible = true"
    @close="visible = false"
  >
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="font-medium"> 右键下面左侧裁剪区开启功能菜单 </span>
        </div>
      </template>
      <el-popover
        :visible="showPopover"
        placement="right"
        width="300px"
        :teleported="false"
      >
        <template #reference>
          <ReCropper
            ref="refCropper"
            class="w-[500px]"
            :src="cropperImg"
            circled
            @cropper="onCropper"
            @readied="showPopover = true"
          />
        </template>
        <div class="flex flex-wrap justify-center items-center text-center">
          <el-image
            v-if="previewImg || cropperImg"
            :src="previewImg || cropperImg"
            :preview-src-list="Array.of(previewImg || cropperImg)"
            fit="cover"
          />
          <div v-if="infos" class="mt-1">
            <p>
              图像大小：{{ parseInt(infos.width) }} ×
              {{ parseInt(infos.height) }}像素
            </p>
            <p>
              文件大小：{{ formatBytes(infos.size) }}（{{ infos.size }} 字节）
            </p>
          </div>
        </div>
      </el-popover>
    </el-card>
    <template #footer>
      <div>
        <el-button :disabled="uploading" @click="open = false">取消</el-button>
        <el-button type="primary" :loading="uploading" @click="uploadImg">
          保存
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped>
.user-info-head {
  position: relative;
  display: inline-block;
  height: 120px;
}

.user-info-head:hover::after {
  position: absolute;
  inset: 0;
  font-size: 24px;
  font-style: normal;
  line-height: 110px;
  color: #eee;
  cursor: pointer;
  content: "+";
  background: rgb(0 0 0 / 50%);
  border-radius: 50%;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
</style>
