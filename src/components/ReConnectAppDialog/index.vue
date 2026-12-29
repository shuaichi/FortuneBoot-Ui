<template>
  <el-dialog
    v-model="visible"
    title="连接好记手机 App"
    width="540px"
    destroy-on-close
    append-to-body
  >
    <div v-loading="loading" class="connect-app-dialog">
      <!-- 明文 HTTP 温和双行 HTTPS 升级引导 -->
      <el-alert
        v-if="pairingModel.isHttpProtocol"
        type="info"
        show-icon
        :closable="false"
        class="mb-4"
        data-testid="http-upgrade-guide"
      >
        <template #title>
          <div class="text-xs leading-relaxed">
            <div>
              当前您正通过明文 HTTP 访问 Web 端，好记手机 App
              为保护账本与登录凭证默认要求 HTTPS 加密连接。
            </div>
            <div>
              建议切换至容器内置自签 HTTPS（如
              <code>{{ pairingModel.suggestedHttpsUrl }}</code
              >）或配置反向代理 SSL 后再扫码配对。
            </div>
          </div>
        </template>
      </el-alert>

      <!-- 1. 服务端地址一键复制 -->
      <div class="pairing-block">
        <div class="pairing-block__label">
          <span>服务端连接地址</span>
          <el-tag
            size="small"
            :type="pairingModel.isHttpProtocol ? 'warning' : 'success'"
            effect="plain"
          >
            {{ pairingModel.isHttpProtocol ? "HTTP 明文" : "HTTPS 加密" }}
          </el-tag>
        </div>
        <div class="flex items-center gap-2">
          <el-input :model-value="pairingModel.serverUrl" readonly />
          <el-button
            type="primary"
            class="!ml-0 shrink-0"
            data-testid="copy-server-url-btn"
            @click="handleCopy(pairingModel.serverUrl, '服务端地址已复制')"
          >
            复制地址
          </el-button>
        </div>
      </div>

      <!-- 2. 自签 TLS 证书 64 位 SHA-256 指纹 + 配对二维码 -->
      <template v-if="pairingModel.hasValidFingerprint">
        <div class="pairing-block mt-4">
          <div class="pairing-block__label">
            <span>自签 TLS 证书 64 位安全指纹（SHA-256）</span>
            <el-tag size="small" type="primary" effect="plain">
              核对短码 TLS-OOB-8：{{ pairingModel.oob8 }}
            </el-tag>
          </div>
          <div class="fingerprint-box" data-testid="tls-fingerprint-box">
            {{ pairingModel.fingerprint64 }}
          </div>
          <div class="mt-2.5 flex flex-wrap items-center gap-2.5">
            <el-button
              type="primary"
              plain
              size="small"
              class="!ml-0"
              data-testid="copy-fingerprint-btn"
              @click="
                handleCopy(
                  pairingModel.fingerprint64,
                  '64 位 TLS 证书安全指纹已复制'
                )
              "
            >
              一键复制 64 位指纹
            </el-button>
            <el-button
              size="small"
              class="!ml-0"
              data-testid="copy-pairing-uri-btn"
              @click="
                handleCopy(pairingModel.pairingUri, 'App 安全配对链接已复制')
              "
            >
              复制配对链接
            </el-button>
          </div>
        </div>

        <div class="qr-section mt-4">
          <div class="qr-card">
            <img
              v-if="qrDataUrl"
              :src="qrDataUrl"
              alt="好记 App 安全配对二维码"
              class="qr-image"
              data-testid="pairing-qr-img"
            />
            <div v-else class="qr-placeholder">二维码生成中...</div>
          </div>
          <div class="qr-caption">
            打开好记手机 App
            登录页，点击<strong>「扫码配对」</strong>扫描上方二维码，或复制服务端地址与
            64 位指纹粘贴即可建立防劫持加密连接（无需查看服务器终端日志）。
          </div>
        </div>
      </template>

      <!-- 3. 外部公网 CA HTTPS 反代（无自签指纹）说明 -->
      <el-alert
        v-else-if="!loading && !pairingModel.isHttpProtocol"
        type="success"
        show-icon
        :closable="false"
        class="mt-4"
      >
        <template #title>
          <span class="text-xs leading-relaxed">
            当前站点使用外部反向代理 HTTPS。若已配置受信任的公网域名证书（如
            Let's Encrypt），在好记手机 App
            中直接填入上方服务端地址即可连接，无需手动钉扎自签指纹。
          </span>
        </template>
      </el-alert>
    </div>

    <template #footer>
      <el-button @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import QRCode from "qrcode";
import {
  type AppPairingInfoDTO,
  getAppPairingInfoApi
} from "@/api/system/user";
import {
  buildMobilePairingPayload,
  copyTextToClipboard
} from "@/utils/appPairing";
import { message } from "@/utils/message";

defineOptions({
  name: "ReConnectAppDialog"
});

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
}>();

const visible = computed({
  get: () => props.modelValue,
  set: v => emit("update:modelValue", v)
});

const loading = ref(false);
const pairingInfo = ref<AppPairingInfoDTO | null>(null);
const qrDataUrl = ref("");

const pairingModel = computed(() => {
  const loc =
    typeof window !== "undefined" && window.location
      ? {
          protocol: window.location.protocol,
          hostname: window.location.hostname,
          port: window.location.port,
          origin: window.location.origin
        }
      : {
          protocol: "https:",
          hostname: "localhost",
          port: "8443",
          origin: "https://localhost:8443"
        };
  return buildMobilePairingPayload(loc, pairingInfo.value);
});

async function refreshQrCode() {
  const uri = pairingModel.value.pairingUri;
  if (!uri) {
    qrDataUrl.value = "";
    return;
  }
  try {
    qrDataUrl.value = await QRCode.toDataURL(uri, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 212
    });
  } catch {
    qrDataUrl.value = "";
  }
}

async function loadPairingInfo() {
  loading.value = true;
  try {
    const res = await getAppPairingInfoApi();
    pairingInfo.value = res?.data ?? null;
  } catch {
    pairingInfo.value = null;
  } finally {
    loading.value = false;
    await refreshQrCode();
  }
}

async function handleCopy(text: string, successText: string) {
  const ok = await copyTextToClipboard(text);
  if (ok) {
    message(successText, { type: "success" });
  } else {
    message("自动复制受限，请手动选中文本复制", { type: "warning" });
  }
}

watch(
  () => props.modelValue,
  open => {
    if (open) {
      loadPairingInfo();
    }
  },
  { immediate: true }
);
</script>

<style scoped lang="scss">
.connect-app-dialog {
  min-height: 160px;
}

.pairing-block {
  &__label {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
    font-size: 13px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
}

.fingerprint-box {
  padding: 10px 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--el-text-color-primary);
  word-break: break-all;
  user-select: all;
  background-color: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.qr-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: center;
  padding: 16px;
  background-color: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
}

.qr-card {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 224px;
  height: 224px;
  padding: 6px;
  background-color: #fff;
  border-radius: 10px;
  box-shadow: 0 2px 10px rgb(0 0 0 / 6%);
}

.qr-image {
  width: 212px;
  height: 212px;
  object-fit: contain;
}

.qr-placeholder {
  font-size: 12px;
  color: #64748b;
}

.qr-caption {
  max-width: 440px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--el-text-color-regular);
  text-align: center;
}
</style>
