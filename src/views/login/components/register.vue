<template>
  <el-form
    ref="ruleFormRef"
    :model="ruleForm"
    :rules="updateRules"
    size="large"
  >
    <Motion>
      <el-form-item
        :rules="[
          {
            required: true,
            message: '请输入昵称',
            trigger: 'blur'
          }
        ]"
        prop="nickname"
      >
        <el-input
          v-model="ruleForm.nickname"
          clearable
          placeholder="昵称"
          :prefix-icon="useRenderIcon(nickname)"
        />
      </el-form-item>
    </Motion>
    <Motion>
      <el-form-item
        :rules="[
          {
            required: true,
            message: '请选择角色',
            trigger: 'blur'
          }
        ]"
        prop="roleId"
      >
        <el-select
          v-model="ruleForm.roleId"
          clearable
          placeholder="角色"
          style="width: 100%"
        >
          <template #prefix>
            <role />
          </template>
          <el-option
            v-for="item in roleOptions"
            :key="item.roleId"
            :label="item.roleName"
            :value="item.roleId"
          />
        </el-select>
      </el-form-item>
    </Motion>
    <Motion>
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
          clearable
          placeholder="账号"
          :prefix-icon="useRenderIcon(User)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="200">
      <el-form-item prop="password">
        <el-input
          v-model="ruleForm.password"
          clearable
          show-password
          placeholder="密码"
          :prefix-icon="useRenderIcon(Lock)"
        />
      </el-form-item>
    </Motion>

    <Motion :delay="250">
      <el-form-item :rules="repeatPasswordRule" prop="repeatPassword">
        <el-input
          v-model="ruleForm.repeatPassword"
          clearable
          show-password
          placeholder="确认密码"
          :prefix-icon="useRenderIcon(Lock)"
        />
      </el-form-item>
    </Motion>

    <Motion v-if="captchaEnabled" :delay="280">
      <el-form-item
        :rules="[
          {
            required: true,
            message: '请输入验证码',
            trigger: 'blur'
          }
        ]"
        prop="captchaCode"
      >
        <el-input
          v-model="ruleForm.captchaCode"
          :prefix-icon="useRenderIcon('ri:shield-keyhole-line')"
          clearable
          placeholder="验证码"
        >
          <template #append>
            <el-image
              :src="captchaCodeBase64"
              style="
                justify-content: center;
                width: 120px;
                height: 40px;
                cursor: pointer;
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

    <Motion :delay="300">
      <el-form-item>
        <el-checkbox v-model="checked"> 我已仔细阅读并接受 </el-checkbox>
        <el-button link type="primary"> 隐私政策 </el-button>
      </el-form-item>
    </Motion>

    <Motion :delay="350">
      <el-form-item>
        <el-button
          class="w-full"
          size="default"
          type="primary"
          :loading="loading"
          @click="onUpdate(ruleFormRef)"
        >
          确定
        </el-button>
      </el-form-item>
    </Motion>

    <Motion :delay="400">
      <el-form-item>
        <el-button class="w-full" size="default" @click="onBack">
          返回
        </el-button>
      </el-form-item>
    </Motion>
  </el-form>
</template>
<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import Motion from "../utils/motion";
import { message } from "@/utils/message";
import { updateRules } from "../utils/rule";
import type { FormInstance } from "element-plus";
import { useVerifyCode } from "../utils/verifyCode";
import { useRenderIcon } from "@/components/ReIcon/src/hooks";
import { rsaEncrypt } from "@/utils/crypt";
import Lock from "@iconify-icons/ri/lock-fill";
import User from "@iconify-icons/ri/user-3-fill";
import nickname from "@/assets/svg/nickname.svg";
import role from "@/assets/svg/role.svg";
import {
  getAllowRegisterRoles,
  getCaptchaCode,
  getConfig,
  register,
  RegisterDTO,
  RoleVo
} from "@/api/common/login";

const props = defineProps({
  currentPage: {
    type: Number,
    default: 3
  },
  isCaptchaOn: {
    type: Boolean,
    default: undefined
  },
  passwordRsaSupported: {
    type: Boolean,
    default: true
  }
});

const $pageEmit = defineEmits(["update:currentPage"]);
const checked = ref(false);
const loading = ref(false);
const captchaEnabled = ref(Boolean(props.isCaptchaOn));
const captchaCodeBase64 = ref("");
const isCaptchaThrottled = ref(false);
const ruleForm = reactive<RegisterDTO>({
  username: "",
  nickname: "",
  password: "",
  repeatPassword: "",
  captchaCode: "",
  captchaCodeKey: ""
});
const ruleFormRef = ref<FormInstance>();
const roleOptions = ref<Array<RoleVo>>();
const repeatPasswordRule = [
  {
    validator: (rule, value, callback) => {
      if (!value) {
        callback(new Error("请输入确认密码"));
      } else if (ruleForm.password !== value) {
        callback(new Error("两次密码不一致"));
      } else {
        callback();
      }
    },
    trigger: "blur"
  }
];

async function fetchCaptchaCode() {
  if (!captchaEnabled.value) return;
  try {
    const res = await getCaptchaCode();
    captchaCodeBase64.value = res.data.captchaCodeImg;
    ruleForm.captchaCodeKey = res.data.captchaCodeKey;
  } catch {
    message("获取验证码失败，请稍后重试", { type: "error" });
  }
}

function throttledGetCaptchaCode() {
  if (isCaptchaThrottled.value) return;
  isCaptchaThrottled.value = true;
  fetchCaptchaCode().finally(() => {
    setTimeout(() => {
      isCaptchaThrottled.value = false;
    }, 2000);
  });
}

onMounted(async () => {
  const roles = await getAllowRegisterRoles();
  roleOptions.value = roles.data;
  if (props.isCaptchaOn === undefined) {
    const cfg = await getConfig();
    captchaEnabled.value = Boolean(cfg.data?.isCaptchaOn);
  } else {
    captchaEnabled.value = props.isCaptchaOn;
  }
  await fetchCaptchaCode();
});

const onUpdate = async (formEl: FormInstance | undefined) => {
  if (!formEl) {
    return;
  }
  await formEl.validate(async valid => {
    if (!valid) {
      return;
    }
    if (!checked.value) {
      message("请勾选隐私政策", { type: "warning" });
      return;
    }
    loading.value = true;
    try {
      // 对齐后端 LoginRest.register(RegisterCommand)：携带图形验证码与 RSA 加密密码，避免修改表单绑定原值
      const useRsa = props.passwordRsaSupported !== false;
      const encryptedPassword = useRsa
        ? await rsaEncrypt(ruleForm.password)
        : ruleForm.password;
      const payload: RegisterDTO = {
        username: ruleForm.username,
        nickname: ruleForm.nickname,
        roleId: ruleForm.roleId,
        password: encryptedPassword,
        rsaEncrypted: useRsa
      };
      if (captchaEnabled.value) {
        payload.captchaCode = ruleForm.captchaCode;
        payload.captchaCodeKey = ruleForm.captchaCodeKey;
      }
      await register(payload);
      message("注册成功", {
        type: "success"
      });
      onBack();
    } catch {
      await fetchCaptchaCode();
    } finally {
      loading.value = false;
    }
  });
};

function onBack() {
  useVerifyCode().end();
  $pageEmit("update:currentPage", 0);
}
</script>
