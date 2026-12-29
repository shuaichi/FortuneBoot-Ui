<script setup lang="ts">
import {
  computed,
  onBeforeMount,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  toRaw,
  watch
} from "vue";
import Motion from "./utils/motion";
import { useRouter } from "vue-router";
import { message } from "@/utils/message";
import { loginRules } from "./utils/rule";
import TypeIt from "@/components/ReTypeit";
import register from "./components/register.vue";
import resetPassword from "./components/resetPassword.vue";
import { useNav } from "@/layout/hooks/useNav";
import type { FormInstance } from "element-plus";
import { operates } from "./utils/enums";
import { useLayout } from "@/layout/hooks/useLayout";
import { rsaEncrypt } from "@/utils/crypt";
import { getTopMenu, initRouter } from "@/router/utils";
import { avatar, bg, illustration } from "./utils/static";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { useDataThemeChange } from "@/layout/hooks/useDataThemeChange";
import {
  getIsRememberMe,
  getPassword,
  removePassword,
  saveIsRememberMe,
  savePassword,
  setTokenFromBackend,
  saveUsername,
  getUsername,
  removeUsername
} from "@/utils/auth";

import dayIcon from "@/assets/svg/day.svg?component";
import darkIcon from "@/assets/svg/dark.svg?component";
import Lock from "@iconify-icons/ri/lock-fill";
import User from "@iconify-icons/ri/user-3-fill";
import * as CommonAPI from "@/api/common/login";
import { useUserStoreHook } from "@/store/modules/user";
import { getConfig as getPlatformConfig } from "@/config";
import { getApiVersion, getICP } from "@/api/common/login";

defineOptions({
  name: "Login"
});

const captchaCodeBase64 = ref("");

const isCaptchaOn = ref(false);
const isRegisterEnabled = ref(true);
const isPasswordRsaSupported = ref(true);

const visibleOperates = computed(() =>
  operates.filter(item => item.page !== 3 || isRegisterEnabled.value)
);

const router = useRouter();
const loading = ref(false);
const isRememberMe = ref(false);
const ruleFormRef = ref<FormInstance>();
// 判断登录页面显示哪个组件（0：登录（默认）、1：手机登录、2：二维码登录、3：注册、4：忘记密码）
const currentPage = ref(0);
const appVersion = computed(() => getPlatformConfig()?.Version || "1.9.2");
const apiVersion = ref<string>(null);
const icp = ref<string>(null);

const { initStorage } = useLayout();
initStorage();
const { dataTheme, dataThemeChange } = useDataThemeChange();
dataThemeChange();
const { title } = useNav();

const ruleForm = reactive({
  username: getUsername(),
  password: getPassword(),
  captchaCode: "",
  captchaCodeKey: ""
});

const onLogin = async (formEl: FormInstance | undefined) => {
  loading.value = true;
  if (!formEl) return;
  await formEl.validate(async valid => {
    if (valid) {
      const pwd = await rsaEncrypt(ruleForm.password);
      CommonAPI.loginByPassword({
        username: ruleForm.username,
        password: pwd,
        captchaCode: ruleForm.captchaCode,
        captchaCodeKey: ruleForm.captchaCodeKey
      })
        .then(({ data }) => {
          // 登录成功后 将token存储到sessionStorage中
          setTokenFromBackend(data);
          // 获取后端路由
          initRouter().then(() => {
            router.push(getTopMenu(true).path);
            message("登录成功", { type: "success" });
          });
          if (isRememberMe.value) {
            savePassword(ruleForm.password);
            saveUsername(ruleForm.username);
          }
        })
        .catch(() => {
          //如果登陆失败则重新获取验证码
          getCaptchaCode();
        })
        .finally(() => {
          loading.value = false;
        });
    } else {
      loading.value = false;
    }
  });
};

/** 使用公共函数，避免`removeEventListener`失效 */
function onkeypress({ code }: KeyboardEvent) {
  if (code === "Enter" && currentPage.value === 0) {
    onLogin(ruleFormRef.value);
  }
}

/** 是否正在节流冷却中 */
const isCaptchaThrottled = ref(false);

async function getCaptchaCode() {
  if (isCaptchaOn.value) {
    await CommonAPI.getCaptchaCode()
      .then(res => {
        captchaCodeBase64.value = res.data.captchaCodeImg;
        ruleForm.captchaCodeKey = res.data.captchaCodeKey;
      })
      .catch(() => {
        message("获取验证码失败，请稍后重试", { type: "error" });
      });
  }
}

/** 节流版获取验证码（2秒内不可重复点击） */
function throttledGetCaptchaCode() {
  if (isCaptchaThrottled.value) return;
  isCaptchaThrottled.value = true;
  getCaptchaCode().finally(() => {
    setTimeout(() => {
      isCaptchaThrottled.value = false;
    }, 2000);
  });
}

watch(isRememberMe, newVal => {
  saveIsRememberMe(newVal);
  if (newVal === false) {
    removePassword();
    removeUsername();
  }
});

watch(currentPage, newVal => {
  if (newVal === 0 && isCaptchaOn.value) {
    getCaptchaCode();
  }
});

onBeforeMount(async () => {
  await CommonAPI.getConfig().then(res => {
    isCaptchaOn.value = res.data.isCaptchaOn;
    isRegisterEnabled.value = res.data.registerEnabled !== false;
    isPasswordRsaSupported.value =
      res.data.passwordRsaTransportSupported !== false;
    useUserStoreHook().SET_DICTIONARY(res.data.dictionary);
    // 验证码开启时动态添加校验规则
    if (isCaptchaOn.value) {
      loginRules.captchaCode = [
        { required: true, message: "请输入验证码", trigger: "blur" }
      ];
    }
  });

  await getCaptchaCode();

  isRememberMe.value = getIsRememberMe();
  if (isRememberMe.value) {
    ruleForm.password = getPassword();
    ruleForm.username = getUsername();
  }
});

onMounted(async () => {
  window.document.addEventListener("keypress", onkeypress);
  const version = await getApiVersion();
  apiVersion.value = version.data;
  const icpRes = await getICP();
  icp.value = icpRes.data ? icpRes.data : "暂未配置ICP备案信息";
});

onBeforeUnmount(() => {
  window.document.removeEventListener("keypress", onkeypress);
});
</script>

<template>
  <div class="login-page select-none">
    <img :src="bg" class="wave" alt="" />
    <div class="login-theme-switch">
      <!-- 主题 -->
      <el-switch
        v-model="dataTheme"
        :active-icon="dayIcon"
        :inactive-icon="darkIcon"
        inline-prompt
        @change="dataThemeChange"
      />
    </div>
    <div class="login-container">
      <div class="img">
        <!-- 登录页面的背景图 -->
        <component :is="toRaw(illustration)" />
      </div>
      <div class="login-box">
        <div class="login-form">
          <!-- 登录窗口上面的LOGO -->
          <avatar class="avatar" />
          <Motion>
            <h2 class="outline-none">
              <TypeIt :cursor="false" :speed="150" :values="[title]" />
            </h2>
          </Motion>

          <el-form
            v-if="currentPage === 0"
            ref="ruleFormRef"
            :model="ruleForm"
            :rules="loginRules"
            size="large"
          >
            <Motion :delay="100">
              <el-form-item
                :rules="[
                  {
                    required: true,
                    message: '请输入账号',
                    trigger: 'blur'
                  }
                ]"
                prop="username"
              >
                <el-input
                  v-model="ruleForm.username"
                  :prefix-icon="useRenderIcon(User)"
                  clearable
                  placeholder="账号"
                />
              </el-form-item>
            </Motion>

            <Motion :delay="150">
              <el-form-item prop="password">
                <el-input
                  v-model="ruleForm.password"
                  :prefix-icon="useRenderIcon(Lock)"
                  clearable
                  placeholder="密码"
                  show-password
                />
              </el-form-item>
            </Motion>

            <Motion :delay="200">
              <el-form-item v-if="isCaptchaOn" prop="captchaCode">
                <el-input
                  v-model="ruleForm.captchaCode"
                  :prefix-icon="useRenderIcon('ri:shield-keyhole-line')"
                  clearable
                  placeholder="验证码"
                >
                  <template v-slot:append>
                    <el-image
                      :src="captchaCodeBase64"
                      style="
                        justify-content: center;
                        width: 120px;
                        height: 40px;
                      "
                      @click="throttledGetCaptchaCode"
                    >
                      <template #error>
                        <span>Loading</span>
                      </template>
                    </el-image>
                  </template>
                </el-input>
              </el-form-item>
            </Motion>

            <Motion :delay="250">
              <el-form-item>
                <div class="w-full h-[20px] flex justify-between items-center">
                  <el-checkbox v-model="isRememberMe"> 记住密码</el-checkbox>
                  <el-button link type="primary" @click="currentPage = 4">
                    忘记密码
                  </el-button>
                </div>
                <el-button
                  :loading="loading"
                  class="w-full mt-4"
                  size="default"
                  type="primary"
                  @click="onLogin(ruleFormRef)"
                >
                  登录
                </el-button>
              </el-form-item>
            </Motion>

            <Motion v-if="visibleOperates.length > 0" :delay="300">
              <el-form-item>
                <div class="w-full h-[20px] flex justify-between items-center">
                  <el-button
                    v-for="(item, index) in visibleOperates"
                    :key="index"
                    class="w-full mt-4"
                    size="default"
                    @click="currentPage = item.page"
                  >
                    {{ item.title }}
                  </el-button>
                </div>
              </el-form-item>
            </Motion>
          </el-form>
          <!-- 注册 -->
          <register
            v-if="currentPage === 3"
            v-model:current-page="currentPage"
            :is-captcha-on="isCaptchaOn"
            :password-rsa-supported="isPasswordRsaSupported"
          />
          <!-- 忘记密码 -->
          <resetPassword
            v-if="currentPage === 4"
            v-model:current-page="currentPage"
          />
        </div>
      </div>
    </div>
    <!-- 首屏一屏置底版权与版本栏（半透明磨砂浅/暗玻璃衬底，彻底消除左侧深蓝波浪撞色） -->
    <footer class="login-footer">
      <div class="login-footer__pill">
        <span>Copyright © 2025-2026 FortuneBoot All Rights Reserved.</span>
        <span class="login-footer__divider" aria-hidden="true">|</span>
        <el-link
          class="login-footer__icp"
          href="https://beian.miit.gov.cn"
          rel="external nofollow"
          target="_blank"
          type="primary"
        >
          {{ icp || "加载备案信息中..." }}
        </el-link>
        <span class="login-footer__divider" aria-hidden="true">|</span>
        <span>version: {{ appVersion }}</span>
        <span class="login-footer__divider" aria-hidden="true">|</span>
        <span>api-version: {{ apiVersion || "--" }}</span>
      </div>
    </footer>
  </div>
</template>

<style scoped>
@import url("@/style/login.css");
</style>

<style lang="scss" scoped>
:deep(.el-input-group__append, .el-input-group__prepend) {
  padding: 0;
}

.login-footer__icp {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--fortune-focus-blue, #0059d6);
}

.translation {
  ::v-deep(.el-dropdown-menu__item) {
    padding: 5px 40px;
  }

  .check-zh {
    position: absolute;
    left: 20px;
  }

  .check-en {
    position: absolute;
    left: 20px;
  }
}
</style>
