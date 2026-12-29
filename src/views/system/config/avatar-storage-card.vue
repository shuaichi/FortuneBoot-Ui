<template>
  <el-card
    v-if="isSuperAdmin && configData"
    shadow="never"
    class="avatar-storage-card mb-3"
    data-testid="super-admin-avatar-storage-card"
  >
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="font-semibold text-base">用户头像存储策略</span>
          <el-tag size="small" type="danger" effect="plain">
            仅超级管理员
          </el-tag>
          <el-tag
            size="small"
            :type="
              configData.storageMode === 'DATABASE' ? 'success' : 'primary'
            "
          >
            {{
              configData.storageMode === "DATABASE"
                ? "当前生效：数据库 BLOB"
                : "当前生效：容器安全磁盘"
            }}
          </el-tag>
        </div>
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <el-tag size="small" type="info" effect="plain">
            数据库存量：{{ configData.dbAvatarCount }} 个
          </el-tag>
          <el-tag size="small" type="info" effect="plain">
            当前磁盘子目录：{{ configData.diskAvatarCount }} 个
          </el-tag>
          <el-tag
            v-if="configData.legacyDiskAvatarCount > 0"
            size="small"
            type="warning"
            effect="plain"
          >
            历史旧目录 (/profile/avatar)：{{ configData.legacyDiskAvatarCount }}
            个
          </el-tag>
        </div>
      </div>
    </template>

    <el-form label-width="126px" class="max-w-[880px]">
      <el-form-item label="主存储模式：">
        <el-radio-group v-model="form.storageMode">
          <el-radio value="DATABASE">
            数据库存储（默认推荐 · 存入 sys_user_avatar BLOB，容器迁移零丢失）
          </el-radio>
          <el-radio value="LOCAL_DISK">
            容器安全磁盘存储（仅限 FILE_BASE_DIR 安全沙箱子路径）
          </el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="磁盘相对子目录：">
        <div class="w-full">
          <el-input
            v-model="form.diskSubDir"
            :disabled="form.storageMode !== 'LOCAL_DISK'"
            placeholder="attachment/avatar"
            maxlength="80"
            clearable
          >
            <template #prepend>{{ normalizedBasePrefix }}</template>
          </el-input>
          <div
            v-if="subDirError"
            class="mt-1 text-xs text-[var(--el-color-danger)]"
          >
            {{ subDirError }}
          </div>
          <div
            v-else
            class="mt-1 text-xs text-[var(--el-text-color-secondary)]"
          >
            安全沙箱保护已开启：根目录前缀只读锁定，禁止
            <code>..</code> 穿越、符号链接逃逸与
            <code>tls</code>
            证书目录访问。切换模式后未迁移的历史头像仍支持三级自动回退零 404
            读取。
          </div>
        </div>
      </el-form-item>

      <el-form-item>
        <div class="flex flex-wrap items-center gap-3">
          <el-button
            type="primary"
            class="!ml-0"
            :loading="saving"
            :disabled="Boolean(subDirError)"
            @click="handleSave"
          >
            保存存储策略
          </el-button>
          <el-button
            type="warning"
            plain
            class="!ml-0"
            :loading="migrating"
            @click="handleMigrate"
          >
            一键将存量头像迁移至当前存储介质
          </el-button>
        </div>
      </el-form-item>
    </el-form>

    <el-alert
      v-if="lastMigrateReceipt"
      type="success"
      show-icon
      :closable="true"
      class="mt-1"
      :title="lastMigrateReceipt"
      @close="lastMigrateReceipt = ''"
    />
  </el-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessageBox } from "element-plus";
import {
  type AvatarStorageConfigDTO,
  type AvatarStorageMode,
  getAvatarStorageConfigApi,
  migrateAvatarStorageApi,
  updateAvatarStorageConfigApi
} from "@/api/system/config";
import { useUserStoreHook } from "@/store/modules/user";
import { message } from "@/utils/message";

const SUB_DIR_REGEX = /^[a-zA-Z0-9_-]+(\/[a-zA-Z0-9_-]+)*$/;

const userStore = useUserStoreHook();

const isSuperAdmin = computed(() => {
  const roles = userStore.roles ?? [];
  const uid = Number(userStore.currentUserInfo?.userId);
  return roles.includes("admin") || uid === 1;
});

const configData = ref<AvatarStorageConfigDTO | null>(null);
const saving = ref(false);
const migrating = ref(false);
const lastMigrateReceipt = ref("");

const form = reactive<{
  storageMode: AvatarStorageMode;
  diskSubDir: string;
}>({
  storageMode: "DATABASE",
  diskSubDir: "attachment/avatar"
});

const normalizedBasePrefix = computed(() => {
  const raw = configData.value?.baseRootDir?.trim() || "/data/fortuneboot";
  return raw.endsWith("/") ? raw : `${raw}/`;
});

const subDirError = computed(() => {
  const trimmed = (form.diskSubDir || "").trim();
  if (!trimmed) {
    return "相对子路径不能为空（推荐默认 attachment/avatar）";
  }
  if (!SUB_DIR_REGEX.test(trimmed)) {
    return "子路径仅允许字母、数字、下划线、连字符与单斜杠（禁止以 / 或 . 开头，禁止包含 ..）";
  }
  const firstSegment = trimmed.split("/")[0]?.toLowerCase();
  if (firstSegment === "tls") {
    return "禁止将头像存储路径指向 tls 证书隔离目录";
  }
  return "";
});

function syncFromDto(dto: AvatarStorageConfigDTO) {
  configData.value = dto;
  form.storageMode = dto.storageMode || "DATABASE";
  form.diskSubDir = dto.diskSubDir || "attachment/avatar";
}

async function loadStorageConfig() {
  if (!isSuperAdmin.value) return;
  try {
    const res = await getAvatarStorageConfigApi();
    if (res?.data) {
      syncFromDto(res.data);
    }
  } catch {
    configData.value = null;
  }
}

async function handleSave() {
  if (subDirError.value) {
    message(subDirError.value, { type: "warning" });
    return;
  }
  saving.value = true;
  try {
    const res = await updateAvatarStorageConfigApi({
      storageMode: form.storageMode,
      diskSubDir: form.diskSubDir.trim()
    });
    if (res?.data) {
      syncFromDto(res.data);
    }
    message("头像存储策略已保存并即时生效", { type: "success" });
  } finally {
    saving.value = false;
  }
}

async function handleMigrate() {
  if (!configData.value) return;
  const targetLabel =
    configData.value.storageMode === "DATABASE"
      ? "数据库 sys_user_avatar 表 (BLOB)"
      : `安全磁盘目录 (${configData.value.effectiveDiskDir})`;

  try {
    await ElMessageBox.confirm(
      `即将扫描全量用户头像并将其他介质中的存量文件无损复制归集至当前激活的「${targetLabel}」（原介质文件保留不删，零中断风险）。确认立即执行吗？`,
      "存量头像一键归集迁移",
      {
        type: "info",
        confirmButtonText: "立即迁移",
        cancelButtonText: "取消"
      }
    );
  } catch {
    return;
  }

  migrating.value = true;
  try {
    const res = await migrateAvatarStorageApi();
    const r = res?.data;
    if (r) {
      lastMigrateReceipt.value = `迁移完成（目标：${r.targetLocation}）：共扫描 ${r.scannedCount} 个存量头像，新迁入 ${r.migratedCount} 个，目标已存在跳过 ${r.skippedExistingCount} 个，失败 ${r.failedCount} 个。`;
      message(lastMigrateReceipt.value, {
        type: r.failedCount > 0 ? "warning" : "success"
      });
    }
    await loadStorageConfig();
  } finally {
    migrating.value = false;
  }
}

onMounted(() => {
  loadStorageConfig();
});
</script>

<style scoped lang="scss">
.avatar-storage-card {
  width: 99%;
  border: 1px solid var(--el-border-color-lighter);
}
</style>
